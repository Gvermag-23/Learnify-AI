import Folder from "../models/Folder.js";
import { ApiError } from "../utils/ApiError.js";

/** POST /folders */
export async function createFolder(req, res, next) {
  try {
    const { name, subject } = req.body;
    const userId = req.user.userId;

    if (!name) {
      throw new ApiError(400, "Folder name is required");
    }

    const folder = await Folder.create({ userId, name, subject });

    res.status(201).json({
      success: true,
      message: "Folder created",
      folder,
    });
  } catch (err) {
    next(err);
  }
}

/** GET /folders */
export async function listFolders(req, res, next) {
  try {
    const userId = req.user.userId;
    const folders = await Folder.find({ userId }).sort({ createdAt: -1 });

    res.json({
      success: true,
      folders,
    });
  } catch (err) {
    next(err);
  }
}

/** PATCH /folders/:id */
export async function updateFolder(req, res, next) {
  try {
    const { id } = req.params;
    const { name, subject } = req.body;
    const userId = req.user.userId;

    const folder = await Folder.findOneAndUpdate(
      { _id: id, userId },
      { name, subject },
      { new: true, runValidators: true }
    );

    if (!folder) {
      throw new ApiError(404, "Folder not found");
    }

    res.json({
      success: true,
      message: "Folder updated",
      folder,
    });
  } catch (err) {
    next(err);
  }
}

/** DELETE /folders/:id */
export async function deleteFolder(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const folder = await Folder.findOneAndDelete({ _id: id, userId });

    if (!folder) {
      throw new ApiError(404, "Folder not found");
    }

    res.json({
      success: true,
      message: "Folder deleted",
    });
  } catch (err) {
    next(err);
  }
}
