import { describe, expect, it, vi } from 'vitest';
import { requireRateLimit } from '../../../server/middleware/rateLimitMiddleware.js';
import { RATE_LIMIT_MAX } from '../../../server/services/rateLimiterService.js';

function makeResponse() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
}

describe('rateLimitMiddleware', () => {
  it('blocks repeated sensitive requests from the same IP', () => {
    const ip = `198.51.100.${(Date.now() % 200) + 1}`;

    for (let i = 0; i < RATE_LIMIT_MAX; i += 1) {
      const req = { headers: { 'x-forwarded-for': ip }, ip: '127.0.0.1' };
      const res = makeResponse();
      const next = vi.fn();

      requireRateLimit(req, res, next);

      expect(next).toHaveBeenCalledOnce();
      expect(res.status).not.toHaveBeenCalled();
    }

    const blockedReq = { headers: { 'x-forwarded-for': ip }, ip: '127.0.0.1' };
    const blockedRes = makeResponse();
    const blockedNext = vi.fn();

    requireRateLimit(blockedReq, blockedRes, blockedNext);

    expect(blockedNext).not.toHaveBeenCalled();
    expect(blockedRes.status).toHaveBeenCalledWith(429);
    expect(blockedRes.json).toHaveBeenCalledWith({
      error: 'Too many requests. Please try again later.',
    });
  });
});
