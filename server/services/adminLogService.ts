import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

const MAX_LOG_LIMIT = 100;
const DEFAULT_LOG_LIMIT = 50;
const SENSITIVE_KEY_PATTERN = /password|token|secret|key|authorization|signed|url/i;

export type AdminLogType = 'audit' | 'system' | 'all';

export interface AuditLogInput {
  actorUserId?: string | null;
  targetUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  assetId?: string | null;
  status?: string;
  message: string;
  metadata?: Record<string, unknown> | null;
}

export interface SystemLogInput {
  userId?: string | null;
  level?: string;
  source: string;
  method?: string | null;
  route?: string | null;
  statusCode?: number | null;
  message: string;
  metadata?: Record<string, unknown> | null;
}

export interface AdminLogQuery {
  type?: AdminLogType;
  userId?: string | null;
  limit?: number | string | null;
  cursor?: string | null;
}

export interface AdminLogRow {
  id: string;
  logType: 'audit' | 'system';
  createdAt: Date;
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
  metadata?: Prisma.JsonValue | null;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  name?: string | null;
  role: string;
  isActive: boolean;
  createdAt: Date;
  assetCount: number;
  documentCount: number;
  lastActivityAt: Date | null;
  recentSystemErrorCount: number;
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[depth-limit]';
  if (value == null) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
        key,
        SENSITIVE_KEY_PATTERN.test(key) ? '[redacted]' : sanitizeValue(entry, depth + 1),
      ]),
    );
  }
  if (typeof value === 'string') {
    if (/^Bearer\s+/i.test(value) || value.length > 500) return '[redacted]';
    return value;
  }
  return value;
}

function sanitizeMetadata(metadata: Record<string, unknown> | null | undefined): Prisma.InputJsonValue | undefined {
  if (!metadata) return undefined;
  return sanitizeValue(metadata) as Prisma.InputJsonValue;
}

function normalizeLimit(limit: AdminLogQuery['limit']): number {
  const parsed = Number(limit);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_LOG_LIMIT;
  return Math.min(Math.floor(parsed), MAX_LOG_LIMIT);
}

function normalizeType(type: AdminLogQuery['type']): AdminLogType {
  return type === 'audit' || type === 'system' || type === 'all' ? type : 'all';
}

export async function createAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: input.actorUserId || undefined,
        targetUserId: input.targetUserId || undefined,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId || undefined,
        assetId: input.assetId || undefined,
        status: input.status || 'success',
        message: input.message,
        metadata: sanitizeMetadata(input.metadata),
      },
    });
  } catch (error) {
    console.warn('Failed to write audit log', error);
  }
}

export async function createSystemLog(input: SystemLogInput): Promise<void> {
  try {
    await prisma.systemLog.create({
      data: {
        userId: input.userId || undefined,
        level: input.level || 'error',
        source: input.source,
        method: input.method || undefined,
        route: input.route || undefined,
        statusCode: input.statusCode ?? undefined,
        message: input.message,
        metadata: sanitizeMetadata(input.metadata),
      },
    });
  } catch (error) {
    console.warn('Failed to write system log', error);
  }
}

export async function getAdminUserSummaries(): Promise<AdminUserSummary[]> {
  const [users, assetsByUser, documentAuditsByUser, auditByActor, systemErrorsByUser] = await Promise.all([
    prisma.user.findMany({
      select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.asset.groupBy({
      by: ['userId'],
      _count: { _all: true },
      where: { userId: { not: null } },
    }),
    prisma.auditLog.groupBy({
      by: ['targetUserId', 'action'],
      _count: { _all: true },
      where: {
        targetUserId: { not: null },
        action: { in: ['upload_document', 'delete_document'] },
      },
    }),
    prisma.auditLog.groupBy({
      by: ['actorUserId'],
      _max: { createdAt: true },
      where: { actorUserId: { not: null } },
    }),
    prisma.systemLog.groupBy({
      by: ['userId'],
      _count: { _all: true },
      where: {
        userId: { not: null },
        level: 'error',
        createdAt: { gte: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7) },
      },
    }),
  ]);

  const assetCountByUser = new Map<string, number>();
  const documentCountByUser = new Map<string, number>();
  assetsByUser.forEach((row) => {
    if (!row.userId) return;
    assetCountByUser.set(row.userId, row._count._all);
  });

  documentAuditsByUser.forEach((row) => {
    if (!row.targetUserId) return;
    const previous = documentCountByUser.get(row.targetUserId) || 0;
    const delta = row.action === 'upload_document' ? row._count._all : -row._count._all;
    documentCountByUser.set(row.targetUserId, previous + delta);
  });

  const lastActivityByUser = new Map<string, Date | null>();
  auditByActor.forEach((row) => {
    if (row.actorUserId) lastActivityByUser.set(row.actorUserId, row._max.createdAt);
  });

  const errorCountByUser = new Map<string, number>();
  systemErrorsByUser.forEach((row) => {
    if (row.userId) errorCountByUser.set(row.userId, row._count._all);
  });

  return users.map((user) => ({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    assetCount: assetCountByUser.get(user.id) || 0,
    documentCount: Math.max(0, documentCountByUser.get(user.id) || 0),
    lastActivityAt: lastActivityByUser.get(user.id) || null,
    recentSystemErrorCount: errorCountByUser.get(user.id) || 0,
  }));
}

export async function listAdminLogs(query: AdminLogQuery): Promise<{ items: AdminLogRow[]; nextCursor: string | null }> {
  const type = normalizeType(query.type);
  const limit = normalizeLimit(query.limit);
  const cursorDate = query.cursor ? new Date(query.cursor) : null;
  const createdAtFilter = cursorDate && Number.isFinite(cursorDate.getTime()) ? { lt: cursorDate } : undefined;
  const userId = query.userId?.trim() || undefined;

  const auditPromise = type === 'system'
    ? Promise.resolve([])
    : prisma.auditLog.findMany({
        where: {
          ...(createdAtFilter && { createdAt: createdAtFilter }),
          ...(userId && { OR: [{ actorUserId: userId }, { targetUserId: userId }] }),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });

  const systemPromise = type === 'audit'
    ? Promise.resolve([])
    : prisma.systemLog.findMany({
        where: {
          ...(createdAtFilter && { createdAt: createdAtFilter }),
          ...(userId && { userId }),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });

  const [auditRows, systemRows] = await Promise.all([auditPromise, systemPromise]);
  const items: AdminLogRow[] = [
    ...auditRows.map((row) => ({
      id: row.id,
      logType: 'audit' as const,
      createdAt: row.createdAt,
      userId: row.actorUserId,
      targetUserId: row.targetUserId,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      assetId: row.assetId,
      status: row.status,
      message: row.message,
      metadata: row.metadata,
    })),
    ...systemRows.map((row) => ({
      id: row.id,
      logType: 'system' as const,
      createdAt: row.createdAt,
      userId: row.userId,
      level: row.level,
      source: row.source,
      method: row.method,
      route: row.route,
      statusCode: row.statusCode,
      message: row.message,
      metadata: row.metadata,
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);

  const nextCursor = items.length === limit ? items[items.length - 1].createdAt.toISOString() : null;
  return { items, nextCursor };
}
