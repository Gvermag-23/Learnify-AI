import { Router } from "express";
import { getQuiz } from "../controllers/aiController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

router.get("/:id", getQuiz);

export default router;
