import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import healthRouter from "./routes/health.routes.js";
import authRouter from "./routes/auth.routes.js";
import folderRouter from "./routes/folder.routes.js";
import resourceRouter from "./routes/resource.routes.js";
import uploadRouter from "./routes/upload.routes.js";
import internalRouter from "./routes/internal.routes.js";
import aiRouter from "./routes/ai.routes.js";
import quizRouter from "./routes/quiz.routes.js";
import chatRouter from "./routes/chat.routes.js";
import conversationRouter from "./routes/conversation.routes.js";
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

// Rate limiting for expensive/auth endpoints
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many requests, please try again later" },
});

// API routes
app.use("/api/v1/health", healthRouter);
app.use(["/api/v1/auth", "/api/v1/resources/upload", "/api/v1/ai", "/api/v1/chat"], apiLimiter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/folders", folderRouter);
app.use("/api/v1/resources", resourceRouter);
app.use("/api/v1/resources/upload", uploadRouter);
app.use("/api/v1/internal", internalRouter);
app.use("/api/v1/ai", aiRouter);
app.use("/api/v1/quizzes", quizRouter);
app.use("/api/v1/chat", chatRouter);
app.use("/api/v1/conversations", conversationRouter);

// 404 + central error handling (must be last)
app.use(notFound);
app.use(errorHandler);

export default app;
