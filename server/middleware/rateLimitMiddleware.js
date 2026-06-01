import { isRateLimitAllowed } from '../services/rateLimiterService.js';

function getClientIp(req) {
  const forwardedFor = req.headers?.['x-forwarded-for'];
  if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
    return forwardedFor.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function requireRateLimit(req, res, next) {
  if (isRateLimitAllowed(getClientIp(req))) {
    next();
    return;
  }

  res.status(429).json({ error: 'Too many requests. Please try again later.' });
}
