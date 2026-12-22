import mongoose from "mongoose";

const resourceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    folderId: { type: mongoose.Schema.Types.ObjectId, ref: "Folder", default: null, index: true },
    title: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["pdf", "image", "docx", "pptx", "youtube", "text"],
      required: true,
    },
    originalFileName: { type: String, trim: true },
    storageKey: { type: String, trim: true },
    sourceUrl: { type: String, trim: true },
    mimeType: { type: String, trim: true },
    sizeBytes: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["queued", "processing", "ready", "failed"],
      default: "queued",
      index: true,
    },
    errorMessage: { type: String, default: "" },
    pageCount: { type: Number, default: 0 },
    extractedTextStatus: {
      type: String,
      enum: ["pending", "completed", "failed"],
      default: "pending",
    },
    extractedText: { type: String, default: "" },
  },
  { timestamps: true }
);

resourceSchema.index({ userId: 1, status: 1 });
resourceSchema.index({ userId: 1, folderId: 1 });

export default mongoose.model("Resource", resourceSchema);
