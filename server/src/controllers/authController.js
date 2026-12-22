import User from "../models/User.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.NODE_ENV === "production" ? "lax" : "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

function signToken(userId) {
  return jwt.sign({ userId }, env.JWT_SECRET, { expiresIn: "7d" });
}

/** POST /auth/register */
export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      throw new ApiError(400, "Name, email and password are required");
    }

    const existing = await User.findOne({ email });
    if (existing) {
      throw new ApiError(409, "Email already registered");
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({ name, email, passwordHash });
    const token = signToken(user._id);

    res.cookie("token", token, COOKIE_OPTIONS);

    res.status(201).json({
      success: true,
      message: "Account created",
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    next(err);
  }
}

/** POST /auth/login */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new ApiError(400, "Email and password are required");
    }

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      throw new ApiError(401, "Invalid email or password");
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new ApiError(401, "Invalid email or password");
    }

    const token = signToken(user._id);
    res.cookie("token", token, COOKIE_OPTIONS);

    res.json({
      success: true,
      message: "Logged in",
      user: { id: user._id, name: user.name, email: user.email },
    });
  } catch (err) {
    next(err);
  }
}

/** POST /auth/logout */
export async function logout(_req, res) {
  res.clearCookie("token", { path: "/" });
  res.json({ success: true, message: "Logged out" });
}

/** GET /auth/me */
export async function me(req, res, next) {
  try {
    const user = await User.findById(req.user.userId).select("-passwordHash");
    if (!user) {
      throw new ApiError(404, "User not found");
    }
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}
