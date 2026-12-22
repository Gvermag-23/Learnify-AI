import { Router } from "express";
import multer from "multer";
import { uploadResource } from "../controllers/uploadController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

/** Memory storage — buffers stay in RAM, then stream to Cloudinary */
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
});

router.use(authenticate);
router.post("/", upload.single("file"), uploadResource);

export default router;
