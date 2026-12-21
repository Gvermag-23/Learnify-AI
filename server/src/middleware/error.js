import { env } from "../config/env.js";

/** 404 handler — forwards to the central error handler. */
export function notFound(req, res, next) {
  res.status(404);
  next(new Error(`Not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Central error handler.
 * Never leaks stack traces or internal details to the client.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const isOperational = err.isOperational === true;

  // Log unexpected errors server-side only.
  if (statusCode >= 500) {
    console.error("💥 Unhandled error:", err);
  }

  res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500 && env.NODE_ENV === "production"
        ? "Internal server error"
        : err.message || "Internal server error",
  });
}
