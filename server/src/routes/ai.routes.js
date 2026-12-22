import { Router } from "express";
import {
  generateSummary,
  generateNotes,
  generateFlashcards,
  generateQuiz,
  listGeneratedContent,
  listQuizzes,
  getAdaptiveRevision,
} from "../controllers/aiController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

router.post("/resources/:id/summary", generateSummary);
router.post("/resources/:id/notes", generateNotes);
router.post("/resources/:id/flashcards", generateFlashcards);
router.post("/resources/:id/quiz", generateQuiz);
router.get("/resources/:id/content", listGeneratedContent);
router.get("/resources/:id/quizzes", listQuizzes);
router.get("/resources/:id/adaptive-revision", getAdaptiveRevision);

export default router;
