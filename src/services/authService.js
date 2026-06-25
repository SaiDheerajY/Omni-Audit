const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const refreshTokenRepository = require("../repositories/refreshTokenRepository");
const userRepository = require("../repositories/userRepository");
const { env } = require("../config/env");
const AppError = require("../utils/AppError");
const { hashToken } = require("../utils/tokenHash");

function buildAccessToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      tokenType: "access",
    },
    env.jwtSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

function buildRefreshToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      tokenType: "refresh",
    },
    env.jwtSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

function getTokenExpiration(token) {
  const decoded = jwt.decode(token);

  if (!decoded?.exp) {
    throw new Error("Refresh token did not include an expiration.");
  }

  return new Date(decoded.exp * 1000);
}

function toSafeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    created_at: user.created_at,
  };
}

async function createTokenPair(user) {
  const accessToken = buildAccessToken(user);
  const refreshToken = buildRefreshToken(user);

  await refreshTokenRepository.createRefreshToken({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    expiresAt: getTokenExpiration(refreshToken),
  });

  return {
    accessToken,
    refreshToken,
  };
}

async function registerUser({ name, email, password }) {
  const existingUser = await userRepository.findUserByEmail(email);

  if (existingUser) {
    throw new AppError("Email is already registered.", 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await userRepository.createUser({ name, email, passwordHash });
  const tokens = await createTokenPair(user);

  return { user, ...tokens };
}

async function loginUser({ email, password }) {
  const user = await userRepository.findUserByEmail(email);

  if (!user) {
    throw new AppError("Invalid email or password.", 401);
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);

  if (!passwordMatches) {
    throw new AppError("Invalid email or password.", 401);
  }

  const tokens = await createTokenPair(user);

  return {
    ...tokens,
    user: toSafeUser(user),
  };
}

async function refreshSession(refreshToken) {
  if (!refreshToken) {
    throw new AppError("Refresh token is required.", 400);
  }

  let payload;

  try {
    payload = jwt.verify(refreshToken, env.jwtSecret);
  } catch (error) {
    throw new AppError("Invalid or expired refresh token.", 401);
  }

  if (payload.tokenType !== "refresh") {
    throw new AppError("Invalid refresh token.", 401);
  }

  const tokenHash = hashToken(refreshToken);
  const storedToken = await refreshTokenRepository.findActiveRefreshToken(tokenHash);

  if (!storedToken) {
    throw new AppError("Refresh token has been revoked or expired.", 401);
  }

  const user = await userRepository.findUserById(payload.userId);

  if (!user) {
    throw new AppError("User no longer exists.", 401);
  }

  await refreshTokenRepository.revokeRefreshToken(tokenHash);
  const tokens = await createTokenPair(user);

  return {
    ...tokens,
    user,
  };
}

async function logoutUser(refreshToken) {
  if (refreshToken) {
    await refreshTokenRepository.revokeRefreshToken(hashToken(refreshToken));
  }
}

module.exports = {
  loginUser,
  logoutUser,
  refreshSession,
  registerUser,
};
