import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../server/db/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock('bcryptjs', () => ({
  default: {
    hash: vi.fn(),
    compare: vi.fn(),
  },
}));

import bcrypt from 'bcryptjs';
import { prisma } from '../../../server/db/prisma.js';
import {
  createUser,
  deleteUserById,
  findUserByEmail,
  findUserById,
  listUsers,
  setUserActiveById,
  updateUserRole,
  verifyPassword,
} from '../../../server/services/authService.js';

describe('authService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ADMIN_EMAILS;
  });

  describe('createUser', () => {
    it('creates user with normalized email and trimmed name', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      bcrypt.hash.mockResolvedValue('hashed-pass');
      prisma.user.create.mockResolvedValue({
        id: 'u1',
        email: 'test@example.com',
        name: 'Yuval',
      });

      const out = await createUser({
        email: '  TEST@EXAMPLE.COM ',
        password: 'secret123',
        name: '  Yuval ',
      });

      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'test@example.com' } });
      expect(bcrypt.hash).toHaveBeenCalledWith('secret123', 10);
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          email: 'test@example.com',
          passwordHash: 'hashed-pass',
          name: 'Yuval',
          role: 'PARTNER',
        },
      });
      expect(out).toEqual({ id: 'u1', email: 'test@example.com', name: 'Yuval', role: 'PARTNER', isActive: true });
    });

    it('creates admin user when email is configured in ADMIN_EMAILS', async () => {
      process.env.ADMIN_EMAILS = 'owner@example.com';
      prisma.user.findUnique.mockResolvedValue(null);
      bcrypt.hash.mockResolvedValue('hashed-pass');
      prisma.user.create.mockResolvedValue({
        id: 'admin-1',
        email: 'owner@example.com',
        name: null,
        role: 'ADMIN',
      });

      const out = await createUser({
        email: 'owner@example.com',
        password: 'secret123',
      });

      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          email: 'owner@example.com',
          passwordHash: 'hashed-pass',
          name: null,
          role: 'ADMIN',
        },
      });
      expect(out.role).toBe('ADMIN');
    });

    it('throws EMAIL_IN_USE when email already exists', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'existing' });

      await expect(
        createUser({ email: 'test@example.com', password: 'secret123' })
      ).rejects.toThrow('EMAIL_IN_USE');
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('findUserByEmail', () => {
    it('searches by normalized email', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1' });
      await findUserByEmail('  A@B.COM ');
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'a@b.com' } });
    });
  });

  describe('verifyPassword', () => {
    it('returns safe user when password is valid', async () => {
      bcrypt.compare.mockResolvedValue(true);
      const out = await verifyPassword({ id: 'u1', email: 'a@b.com', name: 'A', passwordHash: 'x' }, '123456');
      expect(out).toEqual({ id: 'u1', email: 'a@b.com', name: 'A', role: 'PARTNER', isActive: true });
    });

    it('throws INVALID_CREDENTIALS when password is invalid', async () => {
      bcrypt.compare.mockResolvedValue(false);
      await expect(
        verifyPassword({ id: 'u1', email: 'a@b.com', name: 'A', passwordHash: 'x' }, 'wrong')
      ).rejects.toThrow('INVALID_CREDENTIALS');
    });

    it('throws USER_DISABLED when password is valid but user is inactive', async () => {
      bcrypt.compare.mockResolvedValue(true);
      await expect(
        verifyPassword({ id: 'u1', email: 'a@b.com', name: 'A', passwordHash: 'x', isActive: false }, '123456')
      ).rejects.toThrow('USER_DISABLED');
    });
  });

  describe('findUserById', () => {
    it('uses select to return safe fields only', async () => {
      const createdAt = new Date();
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'a@b.com', name: 'A', role: 'PARTNER', isActive: true, createdAt });
      await findUserById('u1');
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'u1' },
        select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true },
      });
    });
  });

  describe('listUsers', () => {
    it('returns ordered user list with safe fields', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 'u1', email: 'a@b.com', role: 'PARTNER' }]);
      const out = await listUsers();
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      });
      expect(out).toEqual([{ id: 'u1', email: 'a@b.com', name: undefined, role: 'PARTNER', isActive: true }]);
    });
  });

  describe('updateUserRole', () => {
    it('updates a user role', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'a@b.com', role: 'PARTNER' });
      prisma.user.update.mockResolvedValue({ id: 'u1', email: 'a@b.com', name: null, role: 'ADMIN' });
      const out = await updateUserRole('u1', 'ADMIN');
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { role: 'ADMIN' },
      });
      expect(out.role).toBe('ADMIN');
    });
  });

  describe('deleteUserById', () => {
    it('deletes a user after checking existence', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'user@example.com' });
      await deleteUserById('u1');
      expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 'u1' } });
    });

    it('does not delete a configured environment admin', async () => {
      process.env.ADMIN_EMAILS = 'owner@example.com';
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'owner@example.com' });

      await expect(deleteUserById('u1')).rejects.toThrow('ENV_ADMIN_CANNOT_BE_DELETED');
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });
  });

  describe('setUserActiveById', () => {
    it('updates active status after checking existence', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'user@example.com' });
      prisma.user.update.mockResolvedValue({
        id: 'u1',
        email: 'user@example.com',
        name: null,
        role: 'PARTNER',
        isActive: false,
      });

      const out = await setUserActiveById('u1', false);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { isActive: false },
      });
      expect(out.isActive).toBe(false);
    });

    it('does not disable a configured environment admin', async () => {
      process.env.ADMIN_EMAILS = 'owner@example.com';
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'owner@example.com' });

      await expect(setUserActiveById('u1', false)).rejects.toThrow('ENV_ADMIN_CANNOT_BE_DISABLED');
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });
});
