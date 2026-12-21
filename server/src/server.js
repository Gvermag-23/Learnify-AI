import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";

async function start() {
  try {
    await connectDB();

    app.listen(env.PORT, () => {
      console.log(
        `🚀 Learnify API listening on http://localhost:${env.PORT} [${env.NODE_ENV}]`,
      );
    });
  } catch (err) {
    console.error("❌ Failed to start server:", err.message);
    process.exit(1);
  }
}

start();
