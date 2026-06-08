import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../server/db/prisma.js', () => ({
  prisma: {
    auditLog: {
      create: vi.fn(),
      findMany: vi.fn(),
      groupBy: vi.fn(),
    },
    systemLog: {
      create: vi.fn(),
      findMany: vi.fn(),
      groupBy: vi.fn(),
    },
    user: {
      findMany: vi.fn(),
    },
    asset: {
      groupBy: vi.fn(),
    },
  },
}));

import { prisma } from '../../../server/db/prisma.js';
import { createAuditLog, getAdminUserSummaries, listAdminLogs } from '../../../server/services/adminLogService.js';

describe('adminLogService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redacts sensitive metadata before writing audit logs', async () => {
    await createAuditLog({
      actorUserId: 'u1',
      targetUserId: 'u1',
      action: 'upload_document',
      entityType: 'document',
      message: 'Document uploaded',
      metadata: {
        password: 'secret',
        token: 'jwt',
        nested: {
          signedUrl: 'https://example.com/file.pdf?token=abc',
          safe: 'ok',
        },
      },
    });

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        metadata: {
          password: '[redacted]',
          token: '[redacted]',
          nested: {
            signedUrl: '[redacted]',
            safe: 'ok',
          },
        },
      }),
    });
  });

  it('returns privacy-safe user summaries from counts and activity only', async () => {
    const createdAt = new Date('2026-06-08T10:00:00.000Z');
    prisma.user.findMany.mockResolvedValue([
      { id: 'u1', email: 'a@b.com', name: null, role: 'ADMIN', isActive: true, createdAt },
    ]);
    prisma.asset.groupBy.mockResolvedValue([
      { userId: 'u1', _count: { _all: 3 } },
    ]);
    prisma.auditLog.groupBy
      .mockResolvedValueOnce([
        { targetUserId: 'u1', action: 'upload_document', _count: { _all: 2 } },
        { targetUserId: 'u1', action: 'delete_document', _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        { actorUserId: 'u1', _max: { createdAt } },
      ]);
    prisma.systemLog.groupBy.mockResolvedValue([
      { userId: 'u1', _count: { _all: 1 } },
    ]);

    const summaries = await getAdminUserSummaries();

    expect(summaries).toEqual([{
      id: 'u1',
      email: 'a@b.com',
      name: null,
      role: 'ADMIN',
      isActive: true,
      createdAt,
      assetCount: 3,
      documentCount: 1,
      lastActivityAt: createdAt,
      recentSystemErrorCount: 1,
    }]);
  });

  it('combines audit and system logs without exposing raw metadata in the row shape', async () => {
    const createdAt = new Date('2026-06-08T10:00:00.000Z');
    prisma.auditLog.findMany.mockResolvedValue([
      {
        id: 'a1',
        actorUserId: 'u1',
        targetUserId: 'u1',
        action: 'login',
        entityType: 'user',
        entityId: 'u1',
        assetId: null,
        status: 'success',
        message: 'User logged in',
        metadata: null,
        createdAt,
      },
    ]);
    prisma.systemLog.findMany.mockResolvedValue([
      {
        id: 's1',
        userId: 'u1',
        level: 'error',
        source: 'api',
        method: 'GET',
        route: '/api/assets',
        statusCode: 500,
        message: 'boom',
        metadata: null,
        createdAt: new Date('2026-06-08T09:00:00.000Z'),
      },
    ]);

    const logs = await listAdminLogs({ type: 'all', userId: 'u1', limit: 10 });

    expect(logs.items).toHaveLength(2);
    expect(logs.items[0]).toEqual(expect.objectContaining({
      logType: 'audit',
      userId: 'u1',
      action: 'login',
    }));
    expect(logs.nextCursor).toBeNull();
  });
});
