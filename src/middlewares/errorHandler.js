function errorHandler(error, req, res, next) {
  if (error.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      message: "PDF file is too large. Maximum allowed size is 50 MB.",
    });
  }

  const statusCode = error.statusCode || 500;

  if (statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    message: error.isOperational ? error.message : "Internal server error",
  });
}

module.exports = errorHandler;
