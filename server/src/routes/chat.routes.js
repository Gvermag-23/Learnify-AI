import { Router } from "express";
import { chatWithTutor } from "../controllers/conversationController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

router.post("/", chatWithTutor);

export default router;
