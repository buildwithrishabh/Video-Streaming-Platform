import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { Worker, UnrecoverableError } from "bullmq";
import { connectMongo, disconnectMongo } from "../db/mongo.js";
import { redis, disconnectRedis } from "../db/redis.js";
import { Video } from "../modules/video/video.model.js";
import { VIDEO_QUEUE_NAME } from "../queue/video.queue.js";
import { acquireLock, releaseLock } from "../shared/redis/lock.js";
import { downloadObjectToFile } from "../shared/storage/r2.client.js";
import { probeVideo } from "../worker/ffprobe.service.js";
import { logger } from "../shared/logger/logger.js";

async function processVideoJob(job) {
  const { videoId } = job.data;
  const lockKey = `lock:video:${videoId}`;
  const lockToken = await acquireLock(lockKey, 15 * 60 * 1000); // 15 min lock

  if (!lockToken) {
    throw new Error(`Could not acquire lock for video ${videoId}`);
  }

  const workDir = path.join(os.tmpdir(), "streamforge", videoId);

  try {
    const video = await Video.findById(videoId);
    if (!video) {
      throw new UnrecoverableError(`Video ${videoId} not found`);
    }

    // Idempotency check: skip if already completed
    if (video.status === "READY") {
      logger.info({ videoId }, "Video already READY, skipping");
      return;
    }

    video.status = "PROCESSING";
    video.processing = { jobId: job.id, startedAt: new Date() };
    await video.save();

    await fs.mkdir(workDir, { recursive: true });
    const rawFilePath = path.join(workDir, "source");

    logger.info({ videoId }, "Downloading raw video from R2");
    await downloadObjectToFile(video.source.key, rawFilePath);

    logger.info({ videoId }, "Running FFprobe");
    const metadata = await probeVideo(rawFilePath);

    video.source.durationSec = metadata.durationSec;
    video.source.width = metadata.width;
    video.source.height = metadata.height;
    video.source.codec = metadata.codec;
    await video.save();

    // Phase 4 will add FFmpeg transcoding + HLS upload right here!
    logger.info({ videoId, metadata }, "FFprobe metadata saved");
  } catch (err) {
    // Non-video / corrupt files shouldn't be retried 3 times
    if (err?.message?.includes("No video stream")) {
      await Video.findByIdAndUpdate(videoId, {
        status: "FAILED",
        "processing.errorMessage": err.message,
      });
      throw new UnrecoverableError(err.message);
    }
    throw err;
  } finally {
    // Always clean temp disk & release distributed lock
    await Promise.allSettled([
      fs.rm(workDir, { recursive: true, force: true }),
      releaseLock(lockKey, lockToken),
    ]);
  }
}

async function startWorker() {
  await connectMongo();
  const worker = new Worker(VIDEO_QUEUE_NAME, processVideoJob, {
    connection: redis,
    concurrency: 1, // Keep low! FFmep uses multiple CPU cores per job
  });

  worker.on("completed", (job) =>
    logger.info({ jobId: job.id }, "Job Completed"),
  );

  worker.on("failed", (job, err) =>
    logger.error({ jobId: job?.id, err }, "Job failed"),
  );

  const shutdown = async () => {
    logger.info('Shutting down worker...');
    await worker.close(); // Waits for active job to finish cleanly
    await disconnectMongo();
    await disconnectRedis();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startWorker();