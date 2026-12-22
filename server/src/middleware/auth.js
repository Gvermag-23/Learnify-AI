import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

/**
 * Authentication middleware.
 * Reads JWT from HTTP-only cookie and attaches { userId } to req.user.
 */
export function authenticate(req, res, next) {
  const token = req.cookies?.token;

  if (!token) {
    return next(new ApiError(401, "Authentication required"));
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    req.user = { userId: decoded.userId };
    next();
  } catch (err) {
    return next(new ApiError(401, "Invalid or expired token"));
  }
}
