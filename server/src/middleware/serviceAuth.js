import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

/**
 * Authenticates requests coming from the internal FastAPI AI service.
 * Uses a shared secret in the x-service-secret header.
 */
export function authenticateService(req, _res, next) {
  const provided = req.header("x-service-secret");

  if (!env.AI_SERVICE_SECRET || provided !== env.AI_SERVICE_SECRET) {
    return next(new ApiError(401, "Invalid service credentials"));
  }

  next();
}
