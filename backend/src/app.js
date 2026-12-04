import express from "express";
import crypto from "node:crypto";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { logger } from "./shared/logger/logger.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { uploadRouter } from "./modules/uploads/uploads.routes.js";
import { errorMiddleware } from "./shared/middleware/errorMiddleware.js";
import { AppError } from "./shared/errors/AppError.js";

export function createApp() {
  const app = express();

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  // Attach a unique requestId to every request & log request/response
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.headers["x-request-id"] || crypto.randomUUID(),
    }),
  );

  app.use("/health", healthRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/uploads", uploadRouter);

  // 404 handler
  app.use((_req, _res, next) => {
    next(new AppError("Route not found", 404, "NOT_FOUND"));
  });

  app.use(errorMiddleware);
  return app;
}
