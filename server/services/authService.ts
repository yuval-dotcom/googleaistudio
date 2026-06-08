import type { User, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../db/prisma.js';

const SALT_ROUNDS = 10;
const ADMIN_ROLE: UserRole = 'ADMIN';
const PARTNER_ROLE: UserRole = 'PARTNER';
const USER_ROLES = new Set<UserRole>([ADMIN_ROLE, PARTNER_ROLE]);

interface SafeUser {
  id: string;
  email: string;
  name?: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt?: Date;
}

interface UserLike {
  id: string;
  email: string;
  name?: string | null;
  role?: UserRole | null;
  isActive?: boolean | null;
  createdAt?: Date;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function parseAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return parseAdminEmails().includes(normalizeEmail(email));
}

export function normalizeRole(role: unknown): UserRole {
  return USER_ROLES.has(role as UserRole) ? (role as UserRole) : PARTNER_ROLE;
}

export function getEffectiveRole(user?: UserLike | null): UserRole {
  if (!user) return PARTNER_ROLE;
  return isAdminEmail(user.email) ? ADMIN_ROLE : normalizeRole(user.role);
}

function toSafeUser(user: UserLike): SafeUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: getEffectiveRole(user),
    isActive: user.isActive !== false,
    ...(user.createdAt ? { createdAt: user.createdAt } : {}),
  };
}

async function persistEnvAdminRole<T extends UserLike>(user: T | null): Promise<T | User | null> {
  if (!user || !isAdminEmail(user.email) || user.role === ADMIN_ROLE) return user;
  return prisma.user.update({
    where: { id: user.id },
    data: { role: ADMIN_ROLE },
  });
}

export async function createUser({
  email,
  password,
  name,
}: {
  email: string;
  password: string;
  name?: string | null;
}): Promise<SafeUser> {
  const emailNorm = normalizeEmail(email);
  const existing = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (existing) throw new Error('EMAIL_IN_USE');
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      email: emailNorm,
      passwordHash,
      name: name?.trim() || null,
      role: isAdminEmail(emailNorm) ? ADMIN_ROLE : PARTNER_ROLE,
    },
  });
  return toSafeUser(user);
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const emailNorm = normalizeEmail(email);
  return prisma.user.findUnique({ where: { email: emailNorm } });
}

export async function verifyPassword(
  user: UserLike & { passwordHash: string },
  password: string,
): Promise<SafeUser> {
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new Error('INVALID_CREDENTIALS');
  if (user.isActive === false) throw new Error('USER_DISABLED');
  const syncedUser = await persistEnvAdminRole(user);
  return toSafeUser(syncedUser ?? user);
}

export async function findUserById(id: string): Promise<SafeUser | null> {
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true },
  });
  if (!user) return null;
  if (user.isActive === false) return null;
  const syncedUser = await persistEnvAdminRole(user);
  return toSafeUser(syncedUser ?? user);
}

/** List all users (id, email, name, createdAt) - for dev/admin only */
export async function listUsers(): Promise<SafeUser[]> {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  return users.map(toSafeUser);
}

/** Reset password by email (admin flow). */
export async function resetPasswordByEmail(email: string, newPassword: string): Promise<void> {
  const emailNorm = normalizeEmail(email);
  const existing = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (!existing) throw new Error('USER_NOT_FOUND');

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.user.update({
    where: { email: emailNorm },
    data: { passwordHash },
  });
}

export async function resetPasswordById(id: string, newPassword: string): Promise<void> {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new Error('USER_NOT_FOUND');

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.user.update({
    where: { id },
    data: { passwordHash },
  });
}

export async function updateUserRole(id: string, role: UserRole): Promise<SafeUser> {
  if (!USER_ROLES.has(role)) throw new Error('INVALID_ROLE');
  const safeRole = normalizeRole(role);
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new Error('USER_NOT_FOUND');
  if (isAdminEmail(existing.email) && safeRole !== ADMIN_ROLE) {
    throw new Error('ENV_ADMIN_CANNOT_BE_DEMOTED');
  }

  const user = await prisma.user.update({
    where: { id },
    data: { role: safeRole },
  });
  return toSafeUser(user);
}

export async function deleteUserById(id: string): Promise<void> {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new Error('USER_NOT_FOUND');
  if (isAdminEmail(existing.email)) {
    throw new Error('ENV_ADMIN_CANNOT_BE_DELETED');
  }
  await prisma.user.delete({ where: { id } });
}

export async function setUserActiveById(id: string, isActive: boolean): Promise<SafeUser> {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new Error('USER_NOT_FOUND');
  if (isAdminEmail(existing.email) && !isActive) {
    throw new Error('ENV_ADMIN_CANNOT_BE_DISABLED');
  }

  const user = await prisma.user.update({
    where: { id },
    data: { isActive },
  });
  return toSafeUser(user);
}
