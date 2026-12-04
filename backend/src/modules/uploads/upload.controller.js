import { asyncHandler } from "../../shared/middleware/asyncHandler.js";
import * as uploadService from "./upload.service.js";
import { UploadSession } from "./uploadSession.model.js";
import { AppError } from "../../shared/errors/AppError.js";
import {
  initSchema,
  presignSchema,
  confirmPartSchema,
  completeSchema,
} from "./upload.validation.js";

export const initUpload = asyncHandler(async (req, res) => {
  const body = initSchema.parse(req.body);
  const data = await uploadService.initUpload(req.user.id, body);
  res.status(201).json({ success: true, data });
});

export const presignParts = asyncHandler(async (req, res) => {
  const { partNumbers } = presignSchema.parse(req.body);
  const data = await uploadService.presignParts(
    req.params.sessionId,
    req.user.id,
    partNumbers,
  );
  res.status(200).json({ success: true, data });
});

export const confirmPart = asyncHandler(async (req, res) => {
  const body = confirmPartSchema.parse(req.body);
  const data = await uploadService.confirmPart(
    req.params.sessionId,
    req.user.id,
    body,
  );
  res.status(200).json({ success: true, data });
});

export const getUploadSession = asyncHandler(async (req, res) => {
  const session = await UploadSession.findOne({
    _id: req.params.sessionId,
    ownerId: req.user.id,
  });
  if (!session) {
    throw new AppError("Upload session not found", 404, "NOT_FOUND");
  }
  res.status(200).json({ success: true, data: session });
});

export const completeUpload = asyncHandler(async (req, res) => {
  const { parts } = completeSchema.parse(req.body);
  const data = await uploadService.completeUpload(
    req.params.sessionId,
    req.user.id,
    parts,
  );
  res.status(200).json({ success: true, data });
});

export const abortUpload = asyncHandler(async (req, res) => {
  await uploadService.abortUpload(req.params.sessionId, req.user.id);
  res.status(200).json({ success: true, message: "Upload aborted" });
});
