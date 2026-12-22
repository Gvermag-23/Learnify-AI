import mongoose from "mongoose";

const generatedContentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId, ref: "Resource", required: true, index: true },
    type: {
      type: String,
      enum: ["summary", "notes", "flashcards"],
      required: true,
    },
    title: { type: String, default: "" },
    content: { type: mongoose.Schema.Types.Mixed, required: true },
    options: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

generatedContentSchema.index({ userId: 1, resourceId: 1, type: 1, createdAt: -1 });

export default mongoose.model("GeneratedContent", generatedContentSchema);
