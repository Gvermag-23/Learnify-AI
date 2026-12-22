import { Router } from "express";
import {
  createFolder,
  listFolders,
  updateFolder,
  deleteFolder,
} from "../controllers/folderController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

router.post("/", createFolder);
router.get("/", listFolders);
router.patch("/:id", updateFolder);
router.delete("/:id", deleteFolder);

export default router;
