import { Router } from 'express';
import { asyncHandler } from '../../shared/middleware/asyncHandler.js';
import { createRateLimiter } from '../../shared/middleware/rateLimiter.js';
import * as authController from './auth.controller.js';

export const authRouter = Router();

const authLimiter = createRateLimiter({
  windowSec: 60,
  maxRequests: 10,
  prefix: 'rl:auth',
});

authRouter.post('/register', authLimiter, asyncHandler(authController.register));
authRouter.post('/login', authLimiter, asyncHandler(authController.login));
authRouter.post('/refresh', authLimiter, asyncHandler(authController.refresh));
authRouter.post('/logout', asyncHandler(authController.logout));
