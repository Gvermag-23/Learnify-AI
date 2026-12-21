import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import healthRouter from "./routes/health.routes.js";
import { notFound, errorHandler } from "./middleware/error.js";

const app = express();

// Security & parsing middleware
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

// API routes
app.use("/api/v1/health", healthRouter);

// 404 + central error handling (must be last)
app.use(notFound);
app.use(errorHandler);

export default app;
