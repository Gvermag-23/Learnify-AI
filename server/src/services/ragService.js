import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const TIMEOUT_MS = 120_000;

async function callAI(path, method = "POST", body = undefined) {
  let response;
  try {
    response = await fetch(`${env.AI_SERVICE_URL}${path}`, {
      method,
      headers: { "x-service-secret": env.AI_SERVICE_SECRET, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(503, "AI service is unavailable");
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    throw new ApiError(502, "AI service returned an invalid response");
  }
  if (!response.ok) {
    throw new ApiError(
      response.status >= 400 && response.status < 600 ? response.status : 502,
      typeof data.detail === "string" ? data.detail : "AI request failed"
    );
  }
  return data;
}

export const ragService = {
  indexResource: ({ userId, resourceId, title, pages, text }) =>
    callAI("/api/rag/index", "POST", { userId, resourceId, title, pages, text }),

  deleteResource: (userId, resourceId) =>
    callAI(`/api/rag/resources/${resourceId}?userId=${encodeURIComponent(userId)}`, "DELETE"),

  chat: (payload) => callAI("/api/chat", "POST", payload),
};
