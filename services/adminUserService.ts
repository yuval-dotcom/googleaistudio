import type { UserRole } from '../types';
import { getToken } from './nodeAuthService';

export interface AdminUser {
  id: string;
  email: string;
  name?: string | null;
  role: UserRole;
  createdAt?: string;
}

function authHeaders(): HeadersInit {
  const token = getToken();
  if (!token) throw new Error('Authentication required');
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || res.statusText);
  }
  return data;
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  const res = await fetch('/api/auth/users', { headers: authHeaders() });
  return readJson<AdminUser[]>(res);
}

export async function resetAdminUserPassword(userId: string, newPassword: string): Promise<void> {
  const res = await fetch(`/api/auth/users/${userId}/password`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ newPassword }),
  });
  await readJson<{ ok: true }>(res);
}

export async function updateAdminUserRole(userId: string, role: UserRole): Promise<AdminUser> {
  const res = await fetch(`/api/auth/users/${userId}/role`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ role }),
  });
  return readJson<AdminUser>(res);
}

export async function deleteAdminUser(userId: string): Promise<void> {
  const res = await fetch(`/api/auth/users/${userId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || res.statusText);
  }
}
