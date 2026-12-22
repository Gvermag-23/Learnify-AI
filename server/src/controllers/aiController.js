import { z } from "zod";
import Resource from "../models/Resource.js";
import GeneratedContent from "../models/GeneratedContent.js";
import Quiz from "../models/Quiz.js";
import QuizAttempt from "../models/QuizAttempt.js";
import { aiService } from "../services/aiService.js";
import { ApiError } from "../utils/ApiError.js";

const styleSchema = z.enum(["short", "detailed", "bullets", "chapter", "beginner", "exam"]);
const difficultySchema = z.enum(["easy", "medium", "hard", "mixed"]);
const formatSchema = z.enum(["mcq", "true_false", "mixed"]);

const summarySchema = z.object({ style: styleSchema.default("short") });
const notesSchema = z.object({ style: styleSchema.default("detailed") });
const flashcardsSchema = z.object({ count: z.coerce.number().int().min(1).max(30).default(10) });
const quizSchema = z.object({
  difficulty: difficultySchema.default("medium"),
  count: z.coerce.number().int().min(1).max(20).default(5),
  format: formatSchema.default("mcq"),
  topics: z.string().max(500).default(""),
});

function parse(schema, data) {
  const result = schema.safeParse(data || {});
  if (!result.success) {
    throw new ApiError(400, result.error.issues[0]?.message || "Invalid options");
  }
  return result.data;
}

/** Verify ownership and make sure extracted text is available. */
async function loadReadyResource(id, userId) {
  const resource = await Resource.findOne({ _id: id, userId });
  if (!resource) {
    throw new ApiError(404, "Resource not found");
  }
  if (resource.status !== "ready" || !resource.extractedText?.trim()) {
    throw new ApiError(400, "Resource is not ready for AI generation yet");
  }
  return resource;
}

/** POST /ai/resources/:id/summary */
export async function generateSummary(req, res, next) {
  try {
    const options = parse(summarySchema, req.body);
    const resource = await loadReadyResource(req.params.id, req.user.userId);
    const result = await aiService.generateSummary(resource.extractedText, options.style);

    const saved = await GeneratedContent.create({
      userId: req.user.userId,
      resourceId: resource._id,
      type: "summary",
      title: `${resource.title} — ${options.style} summary`,
      content: { summary: result.summary, sectionsProcessed: result.sectionsProcessed },
      options,
    });

    res.json({ success: true, content: saved });
  } catch (err) {
    next(err);
  }
}

/** POST /ai/resources/:id/notes */
export async function generateNotes(req, res, next) {
  try {
    const options = parse(notesSchema, req.body);
    const resource = await loadReadyResource(req.params.id, req.user.userId);
    const result = await aiService.generateNotes(resource.extractedText, options.style);

    const saved = await GeneratedContent.create({
      userId: req.user.userId,
      resourceId: resource._id,
      type: "notes",
      title: result.title,
      content: { sections: result.sections },
      options,
    });

    res.json({ success: true, content: saved });
  } catch (err) {
    next(err);
  }
}

/** POST /ai/resources/:id/flashcards */
export async function generateFlashcards(req, res, next) {
  try {
    const options = parse(flashcardsSchema, req.body);
    const resource = await loadReadyResource(req.params.id, req.user.userId);
    const result = await aiService.generateFlashcards(resource.extractedText, options.count);

    const saved = await GeneratedContent.create({
      userId: req.user.userId,
      resourceId: resource._id,
      type: "flashcards",
      title: `${resource.title} — ${result.cards.length} flashcards`,
      content: { cards: result.cards },
      options,
    });

    res.json({ success: true, content: saved });
  } catch (err) {
    next(err);
  }
}

/** POST /ai/resources/:id/quiz */
export async function generateQuiz(req, res, next) {
  try {
    const options = parse(quizSchema, req.body);
    const resource = await loadReadyResource(req.params.id, req.user.userId);
    const result = await aiService.generateQuiz(resource.extractedText, options);

    const saved = await Quiz.create({
      userId: req.user.userId,
      resourceId: resource._id,
      title: result.title,
      difficulty: options.difficulty,
      questions: result.questions,
      options,
    });

    res.json({ success: true, quiz: saved });
  } catch (err) {
    next(err);
  }
}

/** GET /ai/resources/:id/content?type=summary|notes|flashcards */
export async function listGeneratedContent(req, res, next) {
  try {
    const { id } = req.params;
    const { type } = req.query;
    const userId = req.user.userId;

    const resource = await Resource.findOne({ _id: id, userId });
    if (!resource) {
      throw new ApiError(404, "Resource not found");
    }

    const filter = { userId, resourceId: id };
    if (type) {
      if (!["summary", "notes", "flashcards"].includes(type)) {
        throw new ApiError(400, "Invalid content type");
      }
      filter.type = type;
    }

    const items = await GeneratedContent.find(filter).sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, items });
  } catch (err) {
    next(err);
  }
}

/** GET /ai/resources/:id/quizzes */
export async function listQuizzes(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const resource = await Resource.findOne({ _id: id, userId });
    if (!resource) {
      throw new ApiError(404, "Resource not found");
    }

    const quizzes = await Quiz.find({ userId, resourceId: id }).sort({ createdAt: -1 }).limit(20);
    res.json({ success: true, quizzes });
  } catch (err) {
    next(err);
  }
}

/** GET /quizzes/:id */
export async function getQuiz(req, res, next) {
  try {
    const quiz = await Quiz.findOne({ _id: req.params.id, userId: req.user.userId });
    if (!quiz) {
      throw new ApiError(404, "Quiz not found");
    }
    res.json({ success: true, quiz });
  } catch (err) {
    next(err);
  }
}

/** POST /quizzes/:id/attempts */
export async function submitQuizAttempt(req, res, next) {
  try {
    const { id } = req.params;
    const { answers, timeSpentSeconds } = req.body;
    const userId = req.user.userId;

    if (!Array.isArray(answers) || answers.length === 0) {
      throw new ApiError(400, "Answers array is required");
    }

    const quiz = await Quiz.findOne({ _id: id, userId });
    if (!quiz) {
      throw new ApiError(404, "Quiz not found");
    }

    // Grade the attempt
    let correctCount = 0;
    const gradedAnswers = quiz.questions.map((q, idx) => {
      const userAnswer = answers[idx]?.answer ?? "";
      const isCorrect = userAnswer.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
      if (isCorrect) correctCount++;
      return {
        questionIndex: idx,
        question: q.question,
        userAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect,
        explanation: q.explanation || "",
      };
    });

    const score = Math.round((correctCount / quiz.questions.length) * 100);

    const attempt = await QuizAttempt.create({
      userId,
      quizId: quiz._id,
      resourceId: quiz.resourceId,
      answers: gradedAnswers,
      score,
      totalQuestions: quiz.questions.length,
      correctCount,
      timeSpentSeconds: timeSpentSeconds || 0,
    });

    res.status(201).json({
      success: true,
      attempt: {
        _id: attempt._id,
        score: attempt.score,
        totalQuestions: attempt.totalQuestions,
        correctCount: attempt.correctCount,
        answers: attempt.answers,
        timeSpentSeconds: attempt.timeSpentSeconds,
        completedAt: attempt.completedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

/** GET /quizzes/:id/attempts */
export async function listQuizAttempts(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    const quiz = await Quiz.findOne({ _id: id, userId });
    if (!quiz) {
      throw new ApiError(404, "Quiz not found");
    }

    const attempts = await QuizAttempt.find({ userId, quizId: id })
      .sort({ createdAt: -1 })
      .limit(50)
      .select("-answers"); // Exclude full answers for list view

    res.json({ success: true, attempts });
  } catch (err) {
    next(err);
  }
}

/** GET /quizzes/attempts/:attemptId */
export async function getQuizAttempt(req, res, next) {
  try {
    const { attemptId } = req.params;
    const userId = req.user.userId;

    const attempt = await QuizAttempt.findOne({ _id: attemptId, userId });
    if (!attempt) {
      throw new ApiError(404, "Quiz attempt not found");
    }

    res.json({ success: true, attempt });
  } catch (err) {
    next(err);
  }
}
