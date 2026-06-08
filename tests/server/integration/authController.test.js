import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as authController from '../../../server/controllers/authController.js';

vi.mock('../../../server/services/authService.js', () => ({
  createUser: vi.fn(),
  findUserByEmail: vi.fn(),
  verifyPassword: vi.fn(),
  findUserById: vi.fn(),
  listUsers: vi.fn(),
  resetPasswordById: vi.fn(),
  updateUserRole: vi.fn(),
  setUserActiveById: vi.fn(),
  deleteUserById: vi.fn(),
}));
vi.mock('../../../server/middleware/authMiddleware.js', () => ({
  createToken: vi.fn(() => Promise.resolve('fake-jwt')),
}));
vi.mock('../../../server/services/adminLogService.js', () => ({
  createAuditLog: vi.fn(),
}));

import * as authService from '../../../server/services/authService.js';
import * as authMiddleware from '../../../server/middleware/authMiddleware.js';
import { createAuditLog } from '../../../server/services/adminLogService.js';

function mockRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
}

describe('authController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('register', () => {
    it('returns 400 when email missing', async () => {
      const req = { body: { password: '123456' } };
      const res = mockRes();
      await authController.register(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Email and password are required' });
      expect(authService.createUser).not.toHaveBeenCalled();
    });

    it('returns 400 when password too short', async () => {
      const req = { body: { email: 'a@b.com', password: '12345' } };
      const res = mockRes();
      await authController.register(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Password must be at least 6 characters' });
    });

    it('returns 201 and user+token on success', async () => {
      authService.createUser.mockResolvedValue({ id: '1', email: 'a@b.com', name: null, role: 'PARTNER' });
      const req = { body: { email: 'a@b.com', password: '123456' } };
      const res = mockRes();
      await authController.register(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(authMiddleware.createToken).toHaveBeenCalledWith({ userId: '1', email: 'a@b.com', role: 'PARTNER' });
      expect(res.json).toHaveBeenCalledWith({ user: { id: '1', email: 'a@b.com', name: null, role: 'PARTNER' }, token: 'fake-jwt' });
    });

    it('returns 409 when EMAIL_IN_USE', async () => {
      authService.createUser.mockRejectedValue(new Error('EMAIL_IN_USE'));
      const req = { body: { email: 'a@b.com', password: '123456' } };
      const res = mockRes();
      await authController.register(req, res);
      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith({ error: 'This email is already registered' });
    });
  });

  describe('login', () => {
    it('returns 400 when email or password missing', async () => {
      const res = mockRes();
      await authController.login({ body: {} }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Email and password are required' });
    });

    it('returns 401 when user not found', async () => {
      authService.findUserByEmail.mockResolvedValue(null);
      const req = { body: { email: 'a@b.com', password: '123456' } };
      const res = mockRes();
      await authController.login(req, res);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid email or password' });
    });

    it('returns 401 on invalid password', async () => {
      authService.findUserByEmail.mockResolvedValue({ id: '1', passwordHash: 'x' });
      authService.verifyPassword.mockRejectedValue(new Error('INVALID_CREDENTIALS'));
      const req = { body: { email: 'a@b.com', password: 'wrong' } };
      const res = mockRes();
      await authController.login(req, res);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid email or password' });
    });

    it('returns 403 when user is disabled', async () => {
      authService.findUserByEmail.mockResolvedValue({ id: '1', passwordHash: 'x' });
      authService.verifyPassword.mockRejectedValue(new Error('USER_DISABLED'));
      const req = { body: { email: 'a@b.com', password: '123456' } };
      const res = mockRes();

      await authController.login(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ error: 'This user is disabled' });
    });

    it('returns user and token on success', async () => {
      authService.findUserByEmail.mockResolvedValue({ id: '1', passwordHash: 'x' });
      authService.verifyPassword.mockResolvedValue({ id: '1', email: 'a@b.com', name: 'A', role: 'ADMIN' });
      const req = { body: { email: 'a@b.com', password: '123456' } };
      const res = mockRes();
      await authController.login(req, res);
      expect(res.status).not.toHaveBeenCalledWith(401);
      expect(authMiddleware.createToken).toHaveBeenCalledWith({ userId: '1', email: 'a@b.com', role: 'ADMIN' });
      expect(res.json).toHaveBeenCalledWith({ user: { id: '1', email: 'a@b.com', name: 'A', role: 'ADMIN' }, token: 'fake-jwt' });
    });
  });

  describe('me', () => {
    it('returns 401 when user not found', async () => {
      authService.findUserById.mockResolvedValue(null);
      const req = { userId: 'u1' };
      const res = mockRes();
      await authController.me(req, res);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'User not found' });
    });

    it('returns user when found', async () => {
      const user = { id: 'u1', email: 'a@b.com', name: 'A', createdAt: new Date() };
      authService.findUserById.mockResolvedValue(user);
      const req = { userId: 'u1' };
      const res = mockRes();
      await authController.me(req, res);
      expect(res.json).toHaveBeenCalledWith(user);
    });
  });

  describe('listUsers', () => {
    it('returns users list for admin route', async () => {
      authService.listUsers.mockResolvedValue([{ id: '1', email: 'a@b.com' }]);
      const req = {};
      const res = mockRes();
      await authController.listUsers(req, res);
      expect(res.json).toHaveBeenCalledWith([{ id: '1', email: 'a@b.com' }]);
    });
  });

  describe('admin user actions', () => {
    it('resets a password by user id', async () => {
      const req = { params: { id: 'u1' }, body: { newPassword: '123456' } };
      const res = mockRes();
      await authController.resetUserPassword(req, res);
      expect(authService.resetPasswordById).toHaveBeenCalledWith('u1', '123456');
      expect(res.json).toHaveBeenCalledWith({ ok: true });
      expect(createAuditLog).toHaveBeenCalledWith(expect.objectContaining({
        action: 'password_reset',
        targetUserId: 'u1',
      }));
    });

    it('prevents self-demotion', async () => {
      const req = { params: { id: 'u1' }, userId: 'u1', body: { role: 'PARTNER' } };
      const res = mockRes();
      await authController.updateUserRole(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(authService.updateUserRole).not.toHaveBeenCalled();
    });

    it('deletes another user', async () => {
      const req = { params: { id: 'u2' }, userId: 'u1' };
      const res = { ...mockRes(), send: vi.fn() };
      await authController.deleteUser(req, res);
      expect(authService.deleteUserById).toHaveBeenCalledWith('u2');
      expect(res.status).toHaveBeenCalledWith(204);
      expect(res.send).toHaveBeenCalled();
    });

    it('disables another user and writes audit log', async () => {
      authService.setUserActiveById.mockResolvedValue({
        id: 'u2',
        email: 'other@example.com',
        role: 'PARTNER',
        isActive: false,
      });
      const req = { params: { id: 'u2' }, userId: 'u1', body: { isActive: false } };
      const res = mockRes();

      await authController.updateUserStatus(req, res);

      expect(authService.setUserActiveById).toHaveBeenCalledWith('u2', false);
      expect(createAuditLog).toHaveBeenCalledWith(expect.objectContaining({
        actorUserId: 'u1',
        targetUserId: 'u2',
        action: 'freeze_user',
      }));
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ isActive: false }));
    });

    it('prevents disabling the current user', async () => {
      const req = { params: { id: 'u1' }, userId: 'u1', body: { isActive: false } };
      const res = mockRes();

      await authController.updateUserStatus(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(authService.setUserActiveById).not.toHaveBeenCalled();
    });

    it('returns 400 when deleting a configured environment admin', async () => {
      authService.deleteUserById.mockRejectedValue(new Error('ENV_ADMIN_CANNOT_BE_DELETED'));
      const req = { params: { id: 'admin-1' }, userId: 'u1' };
      const res = { ...mockRes(), send: vi.fn() };

      await authController.deleteUser(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'This user is configured as admin in ADMIN_EMAILS',
      });
    });
  });
});
