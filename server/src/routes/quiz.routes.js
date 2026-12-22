import { Router } from "express";
import {
  getQuiz,
  submitQuizAttempt,
  listQuizAttempts,
  getQuizAttempt,
} from "../controllers/aiController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

router.get("/:id", getQuiz);
router.post("/:id/attempts", submitQuizAttempt);
router.get("/:id/attempts", listQuizAttempts);
router.get("/attempts/:attemptId", getQuizAttempt);

export default router;
