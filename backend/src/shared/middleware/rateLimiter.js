import { redis } from '../../db/redis.js';
import { AppError } from '../errors/AppError.js';

// Fixed-window Redis rate limiter
export function createRateLimiter({ windowSec = 60, maxRequests = 30, prefix = 'rl' }) {
  return async (req, res, next) => {
    const identifier = req.user?.id || req.ip;
    const key = `${prefix}:${identifier}`;

    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, windowSec);
    }

    res.setHeader('X-RateLimit-Limit', maxRequests);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - count));

    if (count > maxRequests) {
      return next(new AppError('Too many requests, please slow down', 429, 'RATE_LIMITED'));
    }

    next();
  };
}
