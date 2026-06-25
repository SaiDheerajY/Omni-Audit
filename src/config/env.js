const path = require("path");
const dotenv = require("dotenv");

dotenv.config();

const rootDir = path.resolve(__dirname, "../..");

function numberFromEnv(name, defaultValue) {
  const value = Number(process.env[name] || defaultValue);

  if (!Number.isFinite(value) || value < 1) {
    return defaultValue;
  }

  return Math.floor(value);
}

const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 3000),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "20m",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiChatModel: process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash",
  geminiEmbeddingModel: process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
  embeddingDimensions: Number(process.env.EMBEDDING_DIMENSIONS || 768),
  geminiEmbeddingBatchSize: numberFromEnv("GEMINI_EMBEDDING_BATCH_SIZE", 10),
  geminiEmbeddingConcurrency: numberFromEnv("GEMINI_EMBEDDING_CONCURRENCY", 1),
  geminiEmbeddingMinIntervalMs: numberFromEnv("GEMINI_EMBEDDING_MIN_INTERVAL_MS", 500),
  pdfWorkerConcurrency: numberFromEnv("PDF_WORKER_CONCURRENCY", 2),
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  uploadDir: path.resolve(rootDir, process.env.UPLOAD_DIR || "uploads"),
};

function requireEnv(name, value) {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
}

function validateServerEnv() {
  requireEnv("DATABASE_URL", env.databaseUrl);
  requireEnv("JWT_SECRET", env.jwtSecret);
}

function validateAiEnv() {
  requireEnv("GEMINI_API_KEY", env.geminiApiKey);
}

module.exports = {
  env,
  rootDir,
  validateAiEnv,
  validateServerEnv,
};
