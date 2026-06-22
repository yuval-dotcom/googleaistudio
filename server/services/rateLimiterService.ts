// Simple in-memory rate limiter for per-IP throttling

export const RATE_LIMIT_WINDOW_MS = 60 * 1000;
export const RATE_LIMIT_MAX = 30;

export interface RateLimitOptions {
  windowMs?: number;
  max?: number;
  bucket?: string;
}

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

export function isRateLimitAllowed(ip: string, options: RateLimitOptions = {}): boolean {
  const windowMs = options.windowMs ?? RATE_LIMIT_WINDOW_MS;
  const max = options.max ?? RATE_LIMIT_MAX;
  const bucket = options.bucket || 'default';
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  let entry = rateLimitMap.get(key);

  if (!entry) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (now >= entry.resetAt) {
    entry = { count: 1, resetAt: now + windowMs };
    rateLimitMap.set(key, entry);
    return true;
  }

  entry.count += 1;
  return entry.count <= max;
}
