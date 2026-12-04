import { Router } from "express";
import { requireAuth } from "../../shared/middleware/authMiddleware.js";
import * as uploadController from "./upload.controller.js";

export const uploadRouter = Router();
uploadRouter.use(requireAuth);

uploadRouter.post("/init", uploadController.initUpload);
uploadRouter.post("/:sessionId/parts/presign", uploadController.presignParts);
uploadRouter.post("/:sessionId/parts/confirm", uploadController.confirmPart);
uploadRouter.get("/:sessionId", uploadController.getUploadSession);
uploadRouter.post("/:sessionId/complete", uploadController.completeUpload);
uploadRouter.delete("/:sessionId", uploadController.abortUpload);
