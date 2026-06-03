import type { NextFunction, Request, Response } from 'express';
import { isRateLimitAllowed } from '../services/rateLimiterService.js';

function getClientIp(req: Request): string {
  const forwardedFor = req.headers?.['x-forwarded-for'];
  if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
    return forwardedFor.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function requireRateLimit(req: Request, res: Response, next: NextFunction): void {
  if (isRateLimitAllowed(getClientIp(req))) {
    next();
    return;
  }

  res.status(429).json({ error: 'Too many requests. Please try again later.' });
}
