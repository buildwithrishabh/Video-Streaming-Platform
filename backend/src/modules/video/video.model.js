import mongoose from "mongoose";

// Single HLS quality variant (e.g. 1080p, 720p)
const renditionSchema = new mongoose.Schema(
  {
    resolution: String,
    bandwidth: Number,
    playlistKey: String,
  },
  { _id: false },
);

const videoSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: { type: String, default: "", maxlength: 150, trim: true },
    description: { type: String, default: "", maxlength: 2000 },
    tags: { type: [String], default: [] },
    visibility: {
      type: String,
      enum: ["public", "private", "unlisted"],
      default: "private",
    },

    // Processing lifecycle: UPLOADING -> QUEUED -> PROCESSING -> READY | FAILED
    status: {
      type: String,
      enum: ["UPLOADING", "QUEUED", "PROCESSING", "READY", "FAILED"],
      default: "UPLOADING",
    },

    // Raw uploaded file details in R2
    source: {
      key: String,
      sizeBytes: Number,
      mimeType: String,
      durationSec: Number,
      width: Number,
      height: Number,
      codec: String,
    },

    // Transcoded HLS streaming output
    hls: {
      masterPlaylistKey: String,
      renditions: [renditionSchema],
      thumbnailKey: String,
    },

    // Background transcoding job state
    processing: {
      jobId: String,
      errorMessage: String,
      startedAt: Date,
      completedAt: Date,
    },
    viewCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

videoSchema.index({ ownerId: 1, createdAt: -1 });
videoSchema.index({ visibility: 1, status: 1, createdAt: -1 });

export const Video = mongoose.model('Video', videoSchema);