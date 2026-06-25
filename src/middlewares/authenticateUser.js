const jwt = require("jsonwebtoken");
const { env } = require("../config/env");
const AppError = require("../utils/AppError");

function authenticateUser(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return next(new AppError("Authentication token is required.", 401));
  }

  try {
    const token = header.slice("Bearer ".length);
    const payload = jwt.verify(token, env.jwtSecret);

    if (payload.tokenType !== "access") {
      return next(new AppError("Access token is required.", 401));
    }

    req.user = {
      id: payload.userId,
      email: payload.email,
    };
    return next();
  } catch (error) {
    return next(new AppError("Invalid or expired authentication token.", 401));
  }
}

module.exports = authenticateUser;
