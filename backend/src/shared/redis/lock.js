import crypto from "node:crypto";
import { redis } from "../../db/redis.js";

export async function acquireLock(key, ttlMs = 300_000) {
  const token = crypto.randomUUID();
  const result = await redis.set(key, token, "PX", ttlMs, "NX");
  return result === "OK" ? token : null;
}

export async function releaseLock(key, token) {
  // Lua script ensures we only delete the lock if WE still own it
  const script = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    else
      return 0
    end
  `;
  await redis.eval(script, 1, key, token);
}
