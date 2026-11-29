import { Router } from "express";
import { isMongoReady } from "../../db/mongo.js";
import { isRedisReady } from "../../db/redis.js";

export const healthRouter = Router();

healthRouter.get("/live", (_req, res) => {
  res.status(200).json({ success: true, status: "alive" });
});

healthRouter.get("/ready", async (_req, res) => {
  const mongoOk = isMongoReady();
  const redisOk = await isRedisReady();
  const ready = mongoOk && redisOk;

  res.status(ready ? 200 : 503).json({
    success: ready,
    checks: {
      mongodb: mongoOk ? "up" : "down",
      redis: redisOk ? "up" : "down",
    },
  });
});
