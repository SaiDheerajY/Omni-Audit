const fs = require("fs");
const multer = require("multer");
const { env } = require("../config/env");
const AppError = require("../utils/AppError");

fs.mkdirSync(env.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination(req, file, callback) {
    callback(null, env.uploadDir);
  },
  filename(req, file, callback) {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    callback(null, `${Date.now()}-${safeName}`);
  },
});

function pdfOnly(req, file, callback) {
  if (file.mimetype !== "application/pdf") {
    return callback(new AppError("Only PDF files are allowed.", 400));
  }

  return callback(null, true);
}

module.exports = multer({
  storage,
  fileFilter: pdfOnly,
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
});
