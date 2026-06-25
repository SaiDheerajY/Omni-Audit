const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const documentRoutes = require("./routes/documentRoutes");
const auditRoutes = require("./routes/auditRoutes");
const errorHandler = require("./middlewares/errorHandler");
const AppError = require("./utils/AppError");
const { env } = require("./config/env");

const app = express();

app.use(
  cors({
    origin: env.clientOrigin,
  })
);
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "OmniAudit API" });
});

app.use("/auth", authRoutes);
app.use("/documents", documentRoutes);
app.use("/audit", auditRoutes);

app.use((req, res, next) => {
  next(new AppError("Route not found.", 404));
});

app.use(errorHandler);

module.exports = app;
