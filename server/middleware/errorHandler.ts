import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../errors/HttpError.js';
import { createSystemLog } from '../services/adminLogService.js';

interface AuthRequest extends Request {
  userId?: string;
}

function logSystemError(err: unknown, req: Request, statusCode: number) {
  if (statusCode < 500) return;
  const message = err instanceof Error ? err.message : 'Unhandled API error';
  void createSystemLog({
    userId: (req as AuthRequest).userId,
    source: 'api',
    method: req.method,
    route: req.path,
    statusCode,
    message,
    metadata: {
      name: err instanceof Error ? err.name : typeof err,
    },
  });
}

// Centralized error-handling middleware
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) {
    return next(err as any);
  }

  // Basic logging for now; can be swapped with a real logger
  // eslint-disable-next-line no-console
  console.error(err);

  if (err instanceof HttpError) {
    logSystemError(err, req, err.status);
    res.status(err.status).json({
      success: false,
      message: err.message,
    });
    return;
  }

  const status = 500;
  logSystemError(err, req, status);
  const message =
    process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : (err as any)?.message || 'Internal server error';

  res.status(status).json({
    success: false,
    message,
  });
}
