import mongoose from "mongoose";

const sourceSchema = new mongoose.Schema(
  {
    resourceId: { type: String, required: true },
    title: { type: String, default: "" },
    page: { type: Number, default: 1 },
    chunkId: { type: String, default: "" },
    excerpt: { type: String, default: "" },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    sources: { type: [sourceSchema], default: [] },
  },
  { timestamps: true }
);

const conversationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    resourceIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Resource" }],
      default: [],
    },
    messages: { type: [messageSchema], default: [] },
  },
  { timestamps: true }
);

conversationSchema.index({ userId: 1, updatedAt: -1 });

export default mongoose.model("Conversation", conversationSchema);
