import { SignJWT, jwtVerify } from 'jose';
import * as authService from '../services/authService.js';

const DEV_JWT_SECRET = 'dev-secret-change-in-production';
const EXPIRY = process.env.JWT_EXPIRY || '7d';

function getJwtSecretValue() {
  const secret = process.env.JWT_SECRET || DEV_JWT_SECRET;
  const production = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const weakSecret = !process.env.JWT_SECRET || secret === DEV_JWT_SECRET || String(secret).length < 32;
  if (production && weakSecret) {
    throw new Error('JWT_SECRET must be set to a strong value in production');
  }
  return secret;
}

function getJwtSecret() {
  return new TextEncoder().encode(getJwtSecretValue());
}

export async function createToken(payload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(getJwtSecret());
}

export async function verifyToken(token) {
  const { payload } = await jwtVerify(token, getJwtSecret());
  return payload;
}

/** Require valid JWT; sets req.userId (and req.userEmail). */
export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  verifyToken(token)
    .then((payload) => {
      req.userId = payload.userId;
      req.userEmail = payload.email;
      next();
    })
    .catch(() => {
      res.status(401).json({ error: 'Invalid or expired token' });
    });
}

/** Require an authenticated admin user. Must run after requireAuth. */
export async function requireAdmin(req, res, next) {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const user = await authService.findUserById(req.userId);
    if (!user || user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    req.userRole = user.role;
    next();
  } catch (error) {
    res.status(500).json({ error: error.message || 'Server error' });
  }
}
