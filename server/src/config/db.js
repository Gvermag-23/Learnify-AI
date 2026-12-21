import mongoose from "mongoose";
import { env } from "./env.js";

/**
 * Connect to MongoDB Atlas.
 * Returns null when MONGODB_URI is not configured (Phase 0 allows
 * the API to boot without a database; the health endpoint reports it).
 */
export async function connectDB() {
  if (!env.MONGODB_URI) {
    console.warn(
      "⚠️  MONGODB_URI is not set — starting without a database connection.",
    );
    return null;
  }

  mongoose.set("strictQuery", true);

  const conn = await mongoose.connect(env.MONGODB_URI);
  console.log(`✅ MongoDB connected: ${conn.connection.host}`);
  return conn;
}
