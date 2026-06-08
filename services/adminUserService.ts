import type { UserRole } from '../types';
import { getToken } from './nodeAuthService';

export interface AdminUser {
  id: string;
  email: string;
  name?: string | null;
  role: UserRole;
  isActive?: boolean;
  createdAt?: string;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  name?: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt?: string;
  assetCount: number;
  documentCount: number;
  lastActivityAt: string | null;
  recentSystemErrorCount: number;
}

export type AdminLogType = 'audit' | 'system' | 'all';

export interface AdminLogEntry {
  id: string;
  logType: 'audit' | 'system';
  createdAt: string;
  userId: string | null;
  targetUserId?: string | null;
  level?: string | null;
  action?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  assetId?: string | null;
  status?: string | null;
  source?: string | null;
  method?: string | null;
  route?: string | null;
  statusCode?: number | null;
  message: string;
}

export interface AdminLogsResponse {
  items: AdminLogEntry[];
  nextCursor: string | null;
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

export async function listAdminUserSummaries(): Promise<AdminUserSummary[]> {
  const res = await fetch('/api/admin/users/summary', { headers: authHeaders() });
  return readJson<AdminUserSummary[]>(res);
}

export async function listAdminLogs({
  type = 'all',
  userId,
  limit = 50,
  cursor,
}: {
  type?: AdminLogType;
  userId?: string;
  limit?: number;
  cursor?: string | null;
} = {}): Promise<AdminLogsResponse> {
  const params = new URLSearchParams({ type, limit: String(limit) });
  if (userId) params.set('userId', userId);
  if (cursor) params.set('cursor', cursor);
  const res = await fetch(`/api/admin/logs?${params.toString()}`, { headers: authHeaders() });
  return readJson<AdminLogsResponse>(res);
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

export async function updateAdminUserStatus(userId: string, isActive: boolean): Promise<AdminUser> {
  const res = await fetch(`/api/auth/users/${userId}/status`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ isActive }),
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
