import { Router } from "express";
import {
  listResources,
  getResource,
  createTextResource,
  deleteResource,
  updateResourceStatus,
  getResourceFile,
} from "../controllers/resourceController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.use(authenticate);

router.get("/", listResources);
router.get("/:id", getResource);
router.get("/:id/file", getResourceFile);
router.post("/text", createTextResource);
router.patch("/:id/status", updateResourceStatus);
router.delete("/:id", deleteResource);

export default router;
