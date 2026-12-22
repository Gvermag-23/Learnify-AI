import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const AI_TIMEOUT_MS = 120_000;

/**
 * Calls the internal FastAPI generation endpoints.
 * The Groq key never leaves the Python AI service.
 */
async function callGeneration(endpoint, payload) {
  let response;
  try {
    response = await fetch(`${env.AI_SERVICE_URL}/api/generate/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-service-secret": env.AI_SERVICE_SECRET,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
  } catch (err) {
    throw new ApiError(503, "AI service is unavailable. Check that FastAPI is running.");
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    throw new ApiError(502, "AI service returned an invalid response");
  }

  if (!response.ok) {
    const detail = data.detail;
    const message =
      typeof detail === "string"
        ? detail
        : "AI generation failed. Please try again.";
    throw new ApiError(response.status >= 400 && response.status < 600 ? response.status : 502, message);
  }

  return data;
}

export const aiService = {
  generateSummary: (text, style) => callGeneration("summary", { text, style }),
  generateNotes: (text, style) => callGeneration("notes", { text, style }),
  generateFlashcards: (text, count) => callGeneration("flashcards", { text, count }),
  generateQuiz: (text, options) => callGeneration("quiz", { text, ...options }),
};
