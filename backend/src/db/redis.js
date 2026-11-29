import Redis from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../shared/logger/logger.js";

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null, // Required later by BullMQ
  enableReadyCheck: true,
});

redis.on("connect", () => logger.info("Redis connected"));
redis.on("error", (err) => logger.error({ err }, "Redis error"));

export async function isRedisReady() {
  try {
    const res = await redis.ping();
    return res === "PONG";
  } catch {
    return false;
  }
}

export async function disconnectRedis() {
  await redis.quit();
  logger.info("Redis disconnected");
}