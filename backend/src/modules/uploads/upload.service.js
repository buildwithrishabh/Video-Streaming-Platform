import crypto from "node:crypto";
import { Video } from "../video/video.model.js";
import { UploadSession } from "./uploadSession.model.js";
import { AppError } from "../../shared/errors/AppError.js";
import * as r2 from "../../shared/storage/r2.client.js";
import { enqueueVideoProcessing } from "../../queue/video.queue.js";

const PART_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per part (R2 minimum is 5 MB last part )
const MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024; // 500 MB
const ALLOWED_MIME_TYPE = new Set([
  "video/mp4",
  "video/quicktime",
  "video/x-matroska",
  "video/webm",
]);

export async function initUpload(
  ownerId,
  { title, description, visibility, fileSizeBytes, mimeType },
) {
  if (!ALLOWED_MIME_TYPE.has(mimeType)) {
    throw new AppError("Unsupported video mime type", 400, "INVALID_MIME_TYPE");
  }

  if (fileSizeBytes > MAX_FILE_SIZE_BYTES) {
    throw new AppError("File exceeds 500 mb limit", 400, "FILE_TOO_LARGE");
  }

  const totalParts = Math.ceil(fileSizeBytes / PART_SIZE_BYTES);

  const video = await Video.create({
    ownerId,
    title,
    description,
    visibility,
    status: "UPLOADING",
    source: { sizeBytes: fileSizeBytes, mimeType },
  });

  const objectKey = `raw/${ownerId}/${video._id}/${crypto.randomUUID()}`;
  const r2UploadId = await r2.createMultipartUploadCommand(objectKey, mimeType);

  video.source.key = objectKey;
  await video.save();

  const session = await UploadSession.create({
    videoId: video._id,
    ownerId,
    r2UploadId,
    objectKey,
    fileSizeBytes,
    partSizeBytes: PART_SIZE_BYTES,
    totalParts,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
  });

  return {
    sessionId: session._id,
    videoId: video._id,
    partSizeBytes: PART_SIZE_BYTES,
    totalParts,
  };
}

export async function presignParts(sessionId, ownerId, partNumbers) {
  const session = await UploadSession.findOne({ _id: sessionId, ownerId });
  if (!session) {
    throw new AppError("Upload session not found", 404, "NOT_FOUND");
  }
  if (!["INITIATED", "IN_PROGRESS"].includes(session.status)) {
    throw new AppError(
      `Cannot presign parts in status ${session.status}`,
      400,
      "INVALID_STATE",
    );
  }

  const urls = await Promise.all(
    partNumbers.map(async (partNumber) => {
      if (partNumber < 1 || partNumber > session.totalParts) {
        throw new AppError(
          `Invalid partNumber: ${partNumber}`,
          400,
          "INVALID_PART",
        );
      }
      const url = await r2.getPresignedPartUrl(
        session.objectKey,
        session.r2UploadId,
        partNumber,
      );
      return { partNumber, url };
    }),
  );

  if (session.status === "INITIATED") {
    session.status = "IN_PROGRESS";
    await session.save();
  }

  return urls;
}

export async function confirmPart(sessionId, ownerId, { partNumber, eTag }) {
  const session = await UploadSession.findOne({ _id: sessionId, ownerId });
  if (!session) {
    throw new AppError("Upload session not found", 404, "NOT_FOUND");
  }

  // Upset Part ETag cleanly so retries don't create duplicates
  const filtered = session.uploadedParts.filter(
    (p) => p.partNumber !== partNumber,
  );
  filtered.push({ partNumber, eTag });
  session.uploadedParts = filtered;
  await session.save();

  return {
    uploadedCount: session.uploadedParts.length,
    totalParts: session.totalParts,
  };
}

export async function completeUpload(sessionId, ownerId, parts) {
  const session = await UploadSession.findOne({ _id: sessionId, ownerId });
  if (!session)
    throw new AppError("Upload session not found", 404, "NOT_FOUND");
  if (session.status === "COMPLETED") {
    return { videoId: session.videoId, status: "QUEUED" }; // Idempotent response
  }

  if (parts.length !== session.totalParts) {
    throw new AppError(
      `Expected ${session.totalParts} parts, got ${parts.length}`,
      400,
      "INCOMPLETE_UPLOAD",
    );
  }

  await r2.completeMultipartUploadCommand(
    session.objectKey,
    session.r2UploadId,
    parts,
  );

  session.status = "COMPLETED";
  session.uploadedParts = parts;
  await session.save();

  await Video.findByIdAndUpdate(session.videoId, { status: "QUEUED" });

  await enqueueVideoProcessing(session.videoId);
  return { videoId: session.videoId, status: "QUEUED" };
}

export async function abortUpload(sessionId, ownerId) {
  const session = await UploadSession.findOne({ _id: sessionId, ownerId });
  if (!session)
    throw new AppError("Upload session not found", 404, "NOT_FOUND");

  if (session.status === "COMPLETED") {
    throw new AppError("Cannot abort a completed upload", 400, "INVALID_STATE");
  }

  await r2.abortMultipartUploadCommand(session.objectKey, session.r2UploadId);
  session.status = "ABORTED";
  await session.save();
  await Video.findByIdAndUpdate(session.videoId, { status: "FAILED" });
}
