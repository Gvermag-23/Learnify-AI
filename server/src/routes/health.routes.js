import { Router } from "express";
import mongoose from "mongoose";

const router = Router();

const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

/**
 * GET /api/v1/health
 * Liveness + database status probe.
 */
router.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Learnify AI API is running",
    database: DB_STATES[mongoose.connection.readyState] ?? "unknown",
    timestamp: new Date().toISOString(),
  });
});

export default router;
