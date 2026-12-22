import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";
import { ApiError } from "../utils/ApiError.js";

/**
 * Allowed MIME types for uploads.
 * Phase 2 starts with PDF only; more formats added in Phase 2 Step 10.
 */
export const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "text/plain",
];

/** Max file size: 10 MB */
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

/**
 * Validate uploaded file before sending to Cloudinary.
 */
export function validateFile(file) {
  if (!file) {
    throw new ApiError(400, "No file provided");
  }

  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    throw new ApiError(
      400,
      `Unsupported file type: ${file.mimetype}. Allowed: ${ALLOWED_MIME_TYPES.join(", ")}`
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new ApiError(400, `File too large. Max size: ${MAX_FILE_SIZE / (1024 * 1024)} MB`);
  }

  // Verify file signature (magic bytes) instead of trusting browser MIME alone.
  if (file.mimetype === "application/pdf") {
    const header = file.buffer?.subarray(0, 5).toString("latin1");
    if (header !== "%PDF-") {
      throw new ApiError(400, "Invalid PDF file: signature mismatch");
    }
  } else if (file.mimetype === "text/plain") {
    // Reject binary files pretending to be plain text.
    const sample = file.buffer?.subarray(0, 1024) || Buffer.alloc(0);
    if (sample.includes(0)) {
      throw new ApiError(400, "Invalid text file: binary content detected");
    }
  }
}

/**
 * Upload a file buffer to Cloudinary.
 * Returns { secure_url, public_id, bytes, format }.
 */
export async function uploadFile(buffer, originalName, mimeType) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: "raw",
        access_mode: "public",
        filename: originalName,
        folder: "learnify-ai/resources",
        use_filename: true,
        unique_filename: true,
      },
      (error, result) => {
        if (error) {
          reject(new ApiError(500, `Cloudinary upload failed: ${error.message}`));
          return;
        }
        resolve({
          secure_url: result.secure_url,
          public_id: result.public_id,
          bytes: result.bytes,
          format: result.format,
        });
      }
    );

    const readable = Readable.from(buffer);
    readable.pipe(uploadStream);
  });
}

/**
 * Generate a Cloudinary admin-authenticated download URL.
 * Works for raw/PDF files even when the CDN account blocks public raw delivery.
 */
export function getPrivateDownloadUrl(publicId) {
  return cloudinary.utils.private_download_url(publicId, "", {
    resource_type: "raw",
    type: "upload",
  });
}
