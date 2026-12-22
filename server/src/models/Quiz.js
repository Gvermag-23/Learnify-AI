import mongoose from "mongoose";

const questionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["mcq", "true_false", "short_answer"],
      required: true,
    },
    question: { type: String, required: true },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: "" },
  },
  { _id: false }
);

const quizSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId, ref: "Resource", required: true, index: true },
    title: { type: String, required: true },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard", "mixed"],
      default: "medium",
    },
    questions: { type: [questionSchema], required: true },
    options: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

quizSchema.index({ userId: 1, resourceId: 1, createdAt: -1 });

export default mongoose.model("Quiz", quizSchema);
