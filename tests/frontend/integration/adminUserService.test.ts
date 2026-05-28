import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteAdminUser,
  listAdminUsers,
  resetAdminUserPassword,
  updateAdminUserRole,
} from '../../../services/adminUserService';
import { setToken } from '../../../services/nodeAuthService';

describe('adminUserService', () => {
  const mockStorage: Record<string, string> = {};

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => mockStorage[key] ?? null,
      setItem: (key: string, value: string) => {
        mockStorage[key] = value;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        Object.keys(mockStorage).forEach((key) => delete mockStorage[key]);
      },
      length: 0,
      key: () => null,
    });
    Object.keys(mockStorage).forEach((key) => delete mockStorage[key]);
    vi.clearAllMocks();
  });

  it('lists users with auth token', async () => {
    setToken('jwt');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ id: 'u1', email: 'a@b.com', role: 'ADMIN' }],
    });
    vi.stubGlobal('fetch', fetchMock);

    const users = await listAdminUsers();

    expect(fetchMock).toHaveBeenCalledWith('/api/auth/users', {
      headers: {
        Authorization: 'Bearer jwt',
        'Content-Type': 'application/json',
      },
    });
    expect(users[0].role).toBe('ADMIN');
  });

  it('resets user password', async () => {
    setToken('jwt');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
    vi.stubGlobal('fetch', fetchMock);

    await resetAdminUserPassword('u1', '123456');

    expect(fetchMock).toHaveBeenCalledWith('/api/auth/users/u1/password', expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ newPassword: '123456' }),
    }));
  });

  it('updates a user role', async () => {
    setToken('jwt');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'u1', email: 'a@b.com', role: 'PARTNER' }),
    }));

    const user = await updateAdminUserRole('u1', 'PARTNER');

    expect(user.role).toBe('PARTNER');
  });

  it('deletes a user', async () => {
    setToken('jwt');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    await deleteAdminUser('u1');

    expect(fetchMock).toHaveBeenCalledWith('/api/auth/users/u1', expect.objectContaining({
      method: 'DELETE',
    }));
  });
});
