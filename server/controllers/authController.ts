import type { UserRole } from '@prisma/client';
import { createHash, timingSafeEqual } from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import * as authService from '../services/authService.js';
import * as authMiddleware from '../middleware/authMiddleware.js';
import { createAuditLog } from '../services/adminLogService.js';

interface AuthRequest extends Request {
  userId?: string;
}

type AuthBody = {
  email?: string;
  password?: string;
  name?: string | null;
  newPassword?: string;
  role?: string;
  isActive?: boolean;
  adminSecret?: string;
};

function getBody(req: Request): AuthBody {
  return (req.body as AuthBody | undefined) || {};
}

function getMessage(err: unknown, fallback = 'Server error') {
  return err instanceof Error ? err.message : fallback;
}

function secretsMatch(providedSecret: unknown, expectedSecret: string) {
  if (!providedSecret) {
    return false;
  }
  const candidate = Array.isArray(providedSecret) ? providedSecret[0] : providedSecret;
  const candidateHash = createHash('sha256').update(String(candidate)).digest();
  const expectedHash = createHash('sha256').update(expectedSecret).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

export async function register(req: Request, res: Response, _next?: NextFunction) {
  try {
    const { email, password, name } = getBody(req);
    if (!email?.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }
    const user = await authService.createUser({ email, password, name });
    const token = await authMiddleware.createToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });
    void createAuditLog({
      actorUserId: user.id,
      targetUserId: user.id,
      action: 'register',
      entityType: 'user',
      entityId: user.id,
      message: 'User registered',
      metadata: { role: user.role },
    });
    res.status(201).json({ user, token });
  } catch (err) {
    const message = getMessage(err);
    if (message === 'EMAIL_IN_USE') {
      res.status(409).json({ error: 'This email is already registered' });
      return;
    }
    res.status(500).json({ error: message });
  }
}

export async function login(req: Request, res: Response, _next?: NextFunction) {
  try {
    const { email, password } = getBody(req);
    if (!email?.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }
    const dbUser = await authService.findUserByEmail(email);
    if (!dbUser) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    const user = await authService.verifyPassword(dbUser, password);
    const token = await authMiddleware.createToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });
    void createAuditLog({
      actorUserId: user.id,
      targetUserId: user.id,
      action: 'login',
      entityType: 'user',
      entityId: user.id,
      message: 'User logged in',
      metadata: { role: user.role },
    });
    res.json({ user, token });
  } catch (err) {
    const message = getMessage(err);
    if (message === 'INVALID_CREDENTIALS') {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    if (message === 'USER_DISABLED') {
      res.status(403).json({ error: 'This user is disabled' });
      return;
    }
    res.status(500).json({ error: message });
  }
}

export async function me(req: AuthRequest, res: Response, _next?: NextFunction) {
  try {
    const user = await authService.findUserById(req.userId ?? '');
    if (!user) {
      res.status(401).json({ error: 'User not found' });
      return;
    }
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: getMessage(err) });
  }
}

export async function listUsers(_req: AuthRequest, res: Response, _next?: NextFunction) {
  try {
    const users = await authService.listUsers();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: getMessage(err) });
  }
}

export async function resetUserPassword(req: AuthRequest, res: Response, _next?: NextFunction) {
  try {
    const { newPassword } = getBody(req);
    if (!newPassword) {
      res.status(400).json({ error: 'newPassword is required' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }

    await authService.resetPasswordById(req.params.id, newPassword);
    void createAuditLog({
      actorUserId: req.userId,
      targetUserId: req.params.id,
      action: 'password_reset',
      entityType: 'user',
      entityId: req.params.id,
      message: 'Admin reset user password',
    });
    res.json({ ok: true });
  } catch (err) {
    const message = getMessage(err);
    if (message === 'USER_NOT_FOUND') {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.status(500).json({ error: message });
  }
}

export async function updateUserRole(req: AuthRequest, res: Response, _next?: NextFunction) {
  try {
    const { role } = getBody(req);
    if (!role) {
      res.status(400).json({ error: 'role is required' });
      return;
    }
    if (req.params.id === req.userId && role !== 'ADMIN') {
      res.status(400).json({ error: 'You cannot remove your own admin role' });
      return;
    }

    const user = await authService.updateUserRole(req.params.id, role as UserRole);
    void createAuditLog({
      actorUserId: req.userId,
      targetUserId: req.params.id,
      action: 'role_change',
      entityType: 'user',
      entityId: req.params.id,
      message: 'Admin changed user role',
      metadata: { role: user.role },
    });
    res.json(user);
  } catch (err) {
    const message = getMessage(err);
    if (message === 'USER_NOT_FOUND') {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (message === 'ENV_ADMIN_CANNOT_BE_DEMOTED') {
      res.status(400).json({ error: 'This user is configured as admin in ADMIN_EMAILS' });
      return;
    }
    if (message === 'INVALID_ROLE') {
      res.status(400).json({ error: 'Role must be ADMIN or PARTNER' });
      return;
    }
    res.status(500).json({ error: message });
  }
}

export async function updateUserStatus(req: AuthRequest, res: Response, _next?: NextFunction) {
  try {
    const { isActive } = getBody(req);
    if (typeof isActive !== 'boolean') {
      res.status(400).json({ error: 'isActive boolean is required' });
      return;
    }
    if (req.params.id === req.userId && !isActive) {
      res.status(400).json({ error: 'You cannot disable your own user' });
      return;
    }

    const user = await authService.setUserActiveById(req.params.id, isActive);
    void createAuditLog({
      actorUserId: req.userId,
      targetUserId: req.params.id,
      action: isActive ? 'restore_user' : 'freeze_user',
      entityType: 'user',
      entityId: req.params.id,
      message: isActive ? 'Admin restored user access' : 'Admin disabled user access',
      metadata: { isActive: user.isActive },
    });
    res.json(user);
  } catch (err) {
    const message = getMessage(err);
    if (message === 'USER_NOT_FOUND') {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (message === 'ENV_ADMIN_CANNOT_BE_DISABLED') {
      res.status(400).json({ error: 'This user is configured as admin in ADMIN_EMAILS' });
      return;
    }
    res.status(500).json({ error: message });
  }
}

export async function deleteUser(req: AuthRequest, res: Response, _next?: NextFunction) {
  try {
    if (req.params.id === req.userId) {
      res.status(400).json({ error: 'You cannot delete your own user' });
      return;
    }

    await authService.deleteUserById(req.params.id);
    void createAuditLog({
      actorUserId: req.userId,
      targetUserId: req.params.id,
      action: 'delete_user',
      entityType: 'user',
      entityId: req.params.id,
      message: 'Admin deleted user',
    });
    res.status(204).send();
  } catch (err) {
    const message = getMessage(err);
    if (message === 'USER_NOT_FOUND') {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (message === 'ENV_ADMIN_CANNOT_BE_DELETED') {
      res.status(400).json({ error: 'This user is configured as admin in ADMIN_EMAILS' });
      return;
    }
    res.status(500).json({ error: message });
  }
}

export async function adminResetPassword(req: Request, res: Response, _next?: NextFunction) {
  const adminSecret = process.env.ADMIN_RESET_SECRET;
  if (!adminSecret) {
    res.status(503).json({ error: 'Admin reset is not configured' });
    return;
  }

  const body = getBody(req);
  const providedSecret = req.headers['x-admin-secret'] || body.adminSecret;
  if (!secretsMatch(providedSecret, adminSecret)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const { email, newPassword } = body;
    if (!email?.trim() || !newPassword) {
      res.status(400).json({ error: 'Email and newPassword are required' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }

    await authService.resetPasswordByEmail(email, newPassword);
    void createAuditLog({
      action: 'admin_secret_password_reset',
      entityType: 'user',
      status: 'success',
      message: 'Admin secret password reset executed',
    });
    res.json({ ok: true });
  } catch (err) {
    const message = getMessage(err);
    if (message === 'USER_NOT_FOUND') {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.status(500).json({ error: message });
  }
}
