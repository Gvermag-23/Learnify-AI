import { Router } from "express";
import {
  listConversations,
  getConversation,
  renameConversation,
  deleteConversation,
} from "../controllers/conversationController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

router.get("/", listConversations);
router.get("/:id", getConversation);
router.patch("/:id", renameConversation);
router.delete("/:id", deleteConversation);

export default router;
