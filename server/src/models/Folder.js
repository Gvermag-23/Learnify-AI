import mongoose from "mongoose";

const folderSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    subject: { type: String, trim: true },
  },
  { timestamps: true }
);

folderSchema.index({ userId: 1, name: 1 });

export default mongoose.model("Folder", folderSchema);
