const authService = require("../services/authService");
const AppError = require("../utils/AppError");

function validateAuthFields({ name, email, password }, requireName = false) {
  if (requireName && !name?.trim()) {
    throw new AppError("Name is required.", 400);
  }

  if (!email?.trim()) {
    throw new AppError("Email is required.", 400);
  }

  if (!password || password.length < 8) {
    throw new AppError("Password must be at least 8 characters.", 400);
  }
}

async function register(req, res) {
  validateAuthFields(req.body, true);

  const result = await authService.registerUser({
    name: req.body.name.trim(),
    email: req.body.email.trim().toLowerCase(),
    password: req.body.password,
  });

  res.status(201).json(result);
}

async function login(req, res) {
  validateAuthFields(req.body);

  const result = await authService.loginUser({
    email: req.body.email.trim().toLowerCase(),
    password: req.body.password,
  });

  res.json(result);
}

async function refresh(req, res) {
  const result = await authService.refreshSession(req.body.refreshToken);

  res.json(result);
}

async function logout(req, res) {
  await authService.logoutUser(req.body.refreshToken);

  res.json({ message: "Logged out successfully." });
}

module.exports = {
  login,
  logout,
  refresh,
  register,
};
