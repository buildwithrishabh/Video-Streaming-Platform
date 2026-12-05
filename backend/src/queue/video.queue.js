import { Queue } from "bullmq";
import { redis } from "../db/redis.js";

export const VIDEO_QUEUE_NAME = "video-processing";

export const videoQueue = new Queue(VIDEO_QUEUE_NAME, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5000, // 5s -> 10s -> 20s
    },
    removeOnComplete: { count: 100 },
    removeOnFail: false, // Keep failed jobs so we can inspect them (DLQ behaviour)
  },
});

export async function enqueueVideoProcessing(videoId) {
  // Using jobId = videoId guarantees BullMQ won't enqueue duplicate jobs for the same video
  return videoQueue.add(
    "transcode-video",
    { videoId: videoId.toString() },
    { jobId: `video-${videoId.toString()}` },
  );
}
