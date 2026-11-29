import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { connectMongo, disconnectMongo } from "./db/mongo.js";
import { disconnectRedis } from "./db/redis.js";
import { logger } from "./shared/logger/logger.js";

async function start() {
  // 1. Connect database
  await connectMongo();

  // 2. Create Express app
  const app = createApp();

  // 3. Start server
  const server = app.listen(env.PORT, () => {
    logger.info(`Server running on port ${env.PORT}`);
  });

  // 4. Graceful shutdown
  async function shutdown() {
    logger.info("Server shutting down");

    server.close(async () => {
      await disconnectMongo();
      await disconnectRedis();

      logger.info("Shutdown complete");
      process.exit(0);
    });

    // Force exit if keep-alive connections hang for > 10s
    setTimeout(() => {
      logger.error("Forced shutdown due to timeout");
      process.exit(1);
    }, 10_000).unref();
  }

  // Shutdown signals
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

// Start server
start().catch((err) => {
  logger.fatal({ err }, "Server failed to start");
  process.exit(1);
});