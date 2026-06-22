import type { NextFunction, Request, Response } from 'express';
import { isRateLimitAllowed, type RateLimitOptions } from '../services/rateLimiterService.js';

function getClientIp(req: Request): string {
  const forwardedFor = req.headers?.['x-forwarded-for'];
  if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
    return forwardedFor.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createRateLimitMiddleware(options: RateLimitOptions = {}) {
  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (isRateLimitAllowed(getClientIp(req), options)) {
      next();
      return;
    }

    res.status(429).json({ error: 'Too many requests. Please try again later.' });
  };
}

export const requireRateLimit = createRateLimitMiddleware({ bucket: 'auth' });
export const requireUploadRateLimit = createRateLimitMiddleware({
  bucket: 'upload',
  max: 12,
});
export const requireMutationRateLimit = createRateLimitMiddleware({
  bucket: 'mutation',
  max: 60,
});
export const requireAdminRateLimit = createRateLimitMiddleware({
  bucket: 'admin',
  max: 20,
});
