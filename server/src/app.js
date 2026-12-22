import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import healthRouter from "./routes/health.routes.js";
import authRouter from "./routes/auth.routes.js";
import folderRouter from "./routes/folder.routes.js";
import resourceRouter from "./routes/resource.routes.js";
import uploadRouter from "./routes/upload.routes.js";
import internalRouter from "./routes/internal.routes.js";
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
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/folders", folderRouter);
app.use("/api/v1/resources", resourceRouter);
app.use("/api/v1/resources/upload", uploadRouter);
app.use("/api/v1/internal", internalRouter);

// 404 + central error handling (must be last)
app.use(notFound);
app.use(errorHandler);

export default app;
