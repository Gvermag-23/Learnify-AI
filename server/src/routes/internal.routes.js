import { Router } from "express";
import { updateResourceStatusInternal } from "../controllers/resourceController.js";
import { authenticateService } from "../middleware/serviceAuth.js";

const router = Router();

router.use(authenticateService);

router.patch("/resources/:id/status", updateResourceStatusInternal);

export default router;
