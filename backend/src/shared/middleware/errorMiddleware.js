import { ZodError } from 'zod';
import { AppError } from '../errors/AppError.js';
import { logger } from '../logger/logger.js';
import { env } from '../../config/env.js';

export function errorMiddleware(err, req, res, _next) {
  // 1. Handle Zod validation errors cleanly
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: err.flatten().fieldErrors,
      },
      requestId: req.id,
    });
  }

  // 2. Handle known operational errors
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
      requestId: req.id,
    });
  }

  // 3. Unknown programming error: log full error, hide internals in production
  logger.error({ err, requestId: req.id }, 'Unhandled server error');

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: env.NODE_ENV === 'production' ? 'Something went wrong' : err.message,
    },
    requestId: req.id,
  });
}