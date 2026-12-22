import { uploadFile, validateFile, getPrivateDownloadUrl } from "../services/uploadService.js";
import Resource from "../models/Resource.js";
import Folder from "../models/Folder.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

/** POST /resources/upload */
export async function uploadResource(req, res, next) {
  try {
    const userId = req.user.userId;
    const { folderId } = req.body;

    if (!req.file) {
      throw new ApiError(400, "No file uploaded");
    }

    validateFile(req.file);

    // Verify folder ownership if provided
    if (folderId) {
      const folder = await Folder.findOne({ _id: folderId, userId });
      if (!folder) {
        throw new ApiError(404, "Folder not found");
      }
    }

    // Upload to Cloudinary
    const uploadResult = await uploadFile(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype
    );

    // Detect file type from extension or MIME
    let type = "pdf";
    if (req.file.mimetype === "text/plain") {
      type = "text";
    } else if (req.file.originalname.toLowerCase().endsWith(".pdf")) {
      type = "pdf";
    }

    // Create resource record with queued status
    const resource = await Resource.create({
      userId,
      folderId: folderId || null,
      title: req.file.originalname,
      type,
      originalFileName: req.file.originalname,
      storageKey: uploadResult.public_id,
      sourceUrl: uploadResult.secure_url,
      mimeType: req.file.mimetype,
      sizeBytes: uploadResult.bytes,
      status: "queued",
    });

    // Trigger async processing via AI service (fire-and-forget for MVP)
    // In production this would be a BullMQ/Celery job
    fetch(`${env.AI_SERVICE_URL}/api/process`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-service-secret": env.AI_SERVICE_SECRET,
      },
      body: JSON.stringify({
        resourceId: resource._id.toString(),
        userId,
        title: resource.title,
        fileUrl: getPrivateDownloadUrl(uploadResult.public_id),
        type,
      }),
    }).catch((err) => {
      console.error("⚠️  AI service processing request failed:", err.message);
      Resource.findByIdAndUpdate(resource._id, {
        status: "failed",
        errorMessage: "AI processing service is unavailable",
      }).catch(() => {});
    });

    res.status(201).json({
      success: true,
      message: "File uploaded and queued for processing",
      resource,
    });
  } catch (err) {
    next(err);
  }
}
