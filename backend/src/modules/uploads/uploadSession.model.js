import mongoose from "mongoose";

// Uploaded chunk metadata required by R2 to complete a multipart upload
const uploadedPartSchema = new mongoose.Schema(
  {
    partNumber: { type: Number, required: true },
    eTag: { type: String, required: true },
  },
  {
    _id: false,
  },
);

// Tracks an active R2 multipart upload for a video (1-to-1)
const uploadSessionSchema = new mongoose.Schema(
  {
    videoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Video",
      required: true,
      unique: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // R2 multipart identifiers & chunk configuration
    r2UploadId: { type: String, required: true },
    objectKey: { type: String, required: true },
    fileSizeBytes: { type: Number, required: true },
    partSizeBytes: { type: Number, required: true },
    totalParts: { type: Number, required: true },

    uploadedParts: { type: [uploadedPartSchema], default: [] },
    status: {
      type: String,
      enum: ["INITIATED", "IN_PROGRESS", "COMPLETED", "ABORTED", "EXPIRED"],
      default: "INITIATED",
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

uploadSessionSchema.index({ ownerId: 1, status: 1 });
uploadSessionSchema.index({ expiresAt: 1, status: 1 });

export const UploadSession = mongoose.model(
  "UploadSession",
  uploadSessionSchema,
);
