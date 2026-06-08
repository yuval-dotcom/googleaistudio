import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../server/services/authService.js', () => ({
  findUserById: vi.fn(),
}));

import { createToken, verifyToken, requireAuth } from '../../../server/middleware/authMiddleware.js';
import { findUserById } from '../../../server/services/authService.js';

const originalEnv = {
  JWT_SECRET: process.env.JWT_SECRET,
  NODE_ENV: process.env.NODE_ENV,
  VERCEL: process.env.VERCEL,
};

describe('authMiddleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findUserById.mockResolvedValue({
      id: 'u2',
      email: 'u@x.com',
      role: 'PARTNER',
      isActive: true,
    });
  });

  afterEach(() => {
    if (originalEnv.JWT_SECRET === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalEnv.JWT_SECRET;
    if (originalEnv.NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalEnv.NODE_ENV;
    if (originalEnv.VERCEL === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalEnv.VERCEL;
  });

  describe('createToken and verifyToken', () => {
    it('creates token and verifies payload', async () => {
      const payload = { userId: 'u1', email: 'a@b.com' };
      const token = await createToken(payload);
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(0);
      const decoded = await verifyToken(token);
      expect(decoded.userId).toBe('u1');
      expect(decoded.email).toBe('a@b.com');
    });

    it('verifyToken throws on invalid token', async () => {
      await expect(verifyToken('invalid')).rejects.toThrow();
    });

    it('rejects missing or weak JWT secret in production', async () => {
      process.env.NODE_ENV = 'production';
      delete process.env.VERCEL;
      delete process.env.JWT_SECRET;

      await expect(createToken({ userId: 'u1' })).rejects.toThrow(/JWT_SECRET/i);

      process.env.JWT_SECRET = 'short-secret';
      await expect(createToken({ userId: 'u1' })).rejects.toThrow(/JWT_SECRET/i);
    });

    it('allows a strong JWT secret in production', async () => {
      process.env.NODE_ENV = 'production';
      delete process.env.VERCEL;
      process.env.JWT_SECRET = 'this-is-a-long-production-jwt-secret-12345';

      const token = await createToken({ userId: 'u1', email: 'secure@example.com' });
      const decoded = await verifyToken(token);

      expect(decoded.userId).toBe('u1');
      expect(decoded.email).toBe('secure@example.com');
    });
  });

  describe('requireAuth', () => {
    it('returns 401 when no Authorization header', () => {
      const req = { headers: {} };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      const next = vi.fn();
      requireAuth(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Authentication required' });
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 401 when token is not Bearer', () => {
      const req = { headers: { authorization: 'Basic x' } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      const next = vi.fn();
      requireAuth(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    it('calls next and sets req.userId when token is valid', async () => {
      const token = await createToken({ userId: 'u2', email: 'u@x.com' });
      const req = { headers: { authorization: `Bearer ${token}` } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      const next = vi.fn();
      requireAuth(req, res, next);
      await new Promise((r) => setTimeout(r, 5));
      expect(next).toHaveBeenCalled();
      expect(findUserById).toHaveBeenCalledWith('u2');
      expect(req.userId).toBe('u2');
      expect(req.userEmail).toBe('u@x.com');
    });

    it('returns 401 when token user is disabled or missing', async () => {
      findUserById.mockResolvedValue(null);
      const token = await createToken({ userId: 'u2', email: 'u@x.com' });
      const req = { headers: { authorization: `Bearer ${token}` } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      const next = vi.fn();

      requireAuth(req, res, next);
      await new Promise((r) => setTimeout(r, 5));

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'User not found or disabled' });
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 401 when token is invalid', async () => {
      const req = { headers: { authorization: 'Bearer bad-token' } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      const next = vi.fn();
      requireAuth(req, res, next);
      await new Promise((r) => setImmediate(r));
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid or expired token' });
      expect(next).not.toHaveBeenCalled();
    });
  });
});
