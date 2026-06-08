import type { UserRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { type JWTPayload, SignJWT, jwtVerify } from 'jose';
import * as authService from '../services/authService.js';

const DEV_JWT_SECRET = 'dev-secret-change-in-production';
const EXPIRY = process.env.JWT_EXPIRY || '7d';

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
  userRole?: UserRole;
}

export interface AppJwtPayload extends JWTPayload {
  userId?: string;
  email?: string;
  role?: UserRole;
}

function getJwtSecretValue(): string {
  const secret = process.env.JWT_SECRET || DEV_JWT_SECRET;
  const production = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const weakSecret =
    !process.env.JWT_SECRET ||
    secret === DEV_JWT_SECRET ||
    String(secret).length < 32;
  if (production && weakSecret) {
    throw new Error('JWT_SECRET must be set to a strong value in production');
  }
  return secret;
}

function getJwtSecret(): Uint8Array {
  return new TextEncoder().encode(getJwtSecretValue());
}

export async function createToken(payload: AppJwtPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(getJwtSecret());
}

export async function verifyToken(token: string): Promise<AppJwtPayload> {
  const { payload } = await jwtVerify(token, getJwtSecret());
  return payload as AppJwtPayload;
}

/** Require valid JWT; sets req.userId (and req.userEmail). */
export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  verifyToken(token)
    .then(async (payload) => {
      if (!payload.userId) {
        res.status(401).json({ error: 'Invalid or expired token' });
        return;
      }
      const user = await authService.findUserById(payload.userId);
      if (!user) {
        res.status(401).json({ error: 'User not found or disabled' });
        return;
      }
      req.userId = user.id;
      req.userEmail = user.email;
      req.userRole = user.role;
      next();
    })
    .catch(() => {
      res.status(401).json({ error: 'Invalid or expired token' });
    });
}

/** Require an authenticated admin user. Must run after requireAuth. */
export async function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (req.userRole) {
      if (req.userRole !== 'ADMIN') {
        res.status(403).json({ error: 'Admin access required' });
        return;
      }
      next();
      return;
    }
    const user = await authService.findUserById(req.userId);
    if (!user || user.role !== 'ADMIN') {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    req.userRole = user.role;
    next();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Server error';
    res.status(500).json({ error: message });
  }
}
