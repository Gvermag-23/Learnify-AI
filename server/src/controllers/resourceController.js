import { Readable } from "stream";
import Resource from "../models/Resource.js";
import Folder from "../models/Folder.js";
import { getPrivateDownloadUrl } from "../services/uploadService.js";
import { ragService } from "../services/ragService.js";
import { ApiError } from "../utils/ApiError.js";

/** GET /resources */
export async function listResources(req, res, next) {
  try {
    const userId = req.user.userId;
    const { folderId } = req.query;

    const filter = { userId };
    if (folderId) filter.folderId = folderId;

    const resources = await Resource.find(filter).sort({ createdAt: -1 });

    res.json({
      success: true,
      resources,
    });
  } catch (err) {
    next(err);
  }
}

/** GET /resources/:id */
export async function getResource(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const resource = await Resource.findOne({ _id: id, userId });

    if (!resource) {
      throw new ApiError(404, "Resource not found");
    }

    res.json({
      success: true,
      resource,
    });
  } catch (err) {
    next(err);
  }
}

/** POST /resources/text */
export async function createTextResource(req, res, next) {
  try {
    const { title, content, folderId } = req.body;
    const userId = req.user.userId;

    if (!title || !content) {
      throw new ApiError(400, "Title and content are required");
    }

    if (folderId) {
      const folder = await Folder.findOne({ _id: folderId, userId });
      if (!folder) {
        throw new ApiError(404, "Folder not found");
      }
    }

    const resource = await Resource.create({
      userId,
      folderId: folderId || null,
      title,
      type: "text",
      status: "ready",
      extractedTextStatus: "completed",
      extractedText: content,
    });

    // Index pasted text asynchronously so it is searchable by the AI tutor.
    ragService
      .indexResource({ userId, resourceId: resource._id.toString(), title, text: content })
      .catch((err) => console.error("⚠️  Text indexing failed:", err.message));

    res.status(201).json({
      success: true,
      message: "Text resource created",
      resource,
    });
  } catch (err) {
    next(err);
  }
}

/** PATCH /resources/:id/status */
export async function updateResourceStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status, extractedTextStatus, pageCount, errorMessage, extractedText } = req.body;
    const userId = req.user.userId;

    const updateData = {};
    if (status) updateData.status = status;
    if (extractedTextStatus) updateData.extractedTextStatus = extractedTextStatus;
    if (pageCount !== undefined) updateData.pageCount = pageCount;
    if (errorMessage !== undefined) updateData.errorMessage = errorMessage;
    if (extractedText !== undefined) updateData.extractedText = extractedText;

    const resource = await Resource.findOneAndUpdate(
      { _id: id, userId },
      updateData,
      { new: true }
    );

    if (!resource) {
      throw new ApiError(404, "Resource not found");
    }

    res.json({
      success: true,
      message: "Resource status updated",
      resource,
    });
  } catch (err) {
    next(err);
  }
}

/** PATCH /internal/resources/:id/status (AI service callback) */
export async function updateResourceStatusInternal(req, res, next) {
  try {
    const { id } = req.params;
    const { status, extractedTextStatus, pageCount, errorMessage, extractedText } = req.body;

    const updateData = {};
    if (status) updateData.status = status;
    if (extractedTextStatus) updateData.extractedTextStatus = extractedTextStatus;
    if (pageCount !== undefined) updateData.pageCount = pageCount;
    if (errorMessage !== undefined) updateData.errorMessage = errorMessage;
    if (extractedText !== undefined) updateData.extractedText = extractedText;

    const resource = await Resource.findByIdAndUpdate(id, updateData, { new: true });

    if (!resource) {
      throw new ApiError(404, "Resource not found");
    }

    res.json({
      success: true,
      message: "Resource status updated",
      resource,
    });
  } catch (err) {
    next(err);
  }
}

/** GET /resources/:id/file — authenticated proxy for stored files */
export async function getResourceFile(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const resource = await Resource.findOne({ _id: id, userId });
    if (!resource) {
      throw new ApiError(404, "Resource not found");
    }
    if (!resource.storageKey) {
      throw new ApiError(404, "This resource has no uploaded file");
    }

    const downloadUrl = getPrivateDownloadUrl(resource.storageKey);
    const upstream = await fetch(downloadUrl);
    if (!upstream.ok || !upstream.body) {
      throw new ApiError(502, "Unable to retrieve file from storage");
    }

    res.setHeader("Content-Type", resource.mimeType || "application/octet-stream");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${(resource.originalFileName || resource.title).replace(/["\r\n]/g, "")}"`
    );
    res.setHeader("Cache-Control", "private, no-store");

    Readable.fromWeb(upstream.body).pipe(res);
  } catch (err) {
    next(err);
  }
}

/** DELETE /resources/:id */
export async function deleteResource(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const resource = await Resource.findOneAndDelete({ _id: id, userId });

    if (!resource) {
      throw new ApiError(404, "Resource not found");
    }

    ragService
      .deleteResource(userId, id)
      .catch((err) => console.error("⚠️  Vector cleanup failed:", err.message));

    res.json({
      success: true,
      message: "Resource deleted",
    });
  } catch (err) {
    next(err);
  }
}
