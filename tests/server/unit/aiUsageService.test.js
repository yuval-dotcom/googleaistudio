import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../server/db/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn((callback) =>
      callback({
        aiUsage: {
          findUnique: vi.fn(),
          update: vi.fn(),
          create: vi.fn(),
        },
      }),
    ),
  },
}));

import { prisma } from '../../../server/db/prisma.js';
import {
  DEFAULT_AI_DAILY_LIMIT,
  DEFAULT_AI_MONTHLY_LIMIT,
  DEFAULT_AI_REPORT_DAILY_LIMIT,
  DEFAULT_AI_REPORT_MONTHLY_LIMIT,
  claimAiInteraction,
  claimAiUsage,
  getAiDailyLimit,
  getAiLimit,
  getUtcDayStart,
  getUtcMonthStart,
} from '../../../server/services/aiUsageService.js';

const ENV_KEYS = [
  'AI_DAILY_LIMIT',
  'AI_CHAT_DAILY_LIMIT',
  'AI_CHAT_MONTHLY_LIMIT',
  'AI_REPORT_DAILY_LIMIT',
  'AI_REPORT_MONTHLY_LIMIT',
];

describe('aiUsageService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of ENV_KEYS) delete process.env[key];
  });

  it('uses safe defaults for chat and report windows', () => {
    expect(DEFAULT_AI_DAILY_LIMIT).toBe(20);
    expect(DEFAULT_AI_MONTHLY_LIMIT).toBe(300);
    expect(DEFAULT_AI_REPORT_DAILY_LIMIT).toBe(5);
    expect(DEFAULT_AI_REPORT_MONTHLY_LIMIT).toBe(50);
    expect(getAiDailyLimit()).toBe(20);
    expect(getAiLimit('chat', 'month')).toBe(300);
    expect(getAiLimit('report', 'day')).toBe(5);
    expect(getAiLimit('report', 'month')).toBe(50);
  });

  it('keeps AI_DAILY_LIMIT as chat-only fallback', () => {
    process.env.AI_DAILY_LIMIT = '7';
    process.env.AI_REPORT_DAILY_LIMIT = '3';

    expect(getAiDailyLimit()).toBe(7);
    expect(getAiLimit('chat', 'day')).toBe(7);
    expect(getAiLimit('report', 'day')).toBe(3);
  });

  it('lets the new chat-specific limit override the legacy fallback', () => {
    process.env.AI_DAILY_LIMIT = '7';
    process.env.AI_CHAT_DAILY_LIMIT = '11';

    expect(getAiDailyLimit()).toBe(11);
  });

  it('uses UTC day and month boundaries for usage windows', () => {
    const now = new Date('2026-06-04T18:30:00.000Z');

    expect(getUtcDayStart(now).toISOString()).toBe('2026-06-04T00:00:00.000Z');
    expect(getUtcMonthStart(now).toISOString()).toBe('2026-06-01T00:00:00.000Z');
  });

  it('does not touch the database when both daily and monthly limits are disabled', async () => {
    process.env.AI_CHAT_DAILY_LIMIT = '0';
    process.env.AI_CHAT_MONTHLY_LIMIT = '0';

    const result = await claimAiInteraction('user-1', new Date('2026-06-04T10:00:00.000Z'));

    expect(result.allowed).toBe(true);
    expect(result.usageKind).toBe('chat');
    expect(result.limit).toBeNull();
    expect(result.remaining).toBeNull();
    expect(result.windows).toEqual([
      {
        periodType: 'day',
        limit: null,
        used: 0,
        remaining: null,
        resetAt: '2026-06-05T00:00:00.000Z',
      },
      {
        periodType: 'month',
        limit: null,
        used: 0,
        remaining: null,
        resetAt: '2026-07-01T00:00:00.000Z',
      },
    ]);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('claims both daily and monthly usage windows in one transaction', async () => {
    process.env.AI_REPORT_DAILY_LIMIT = '5';
    process.env.AI_REPORT_MONTHLY_LIMIT = '50';
    const tx = {
      aiUsage: {
        findUnique: vi.fn().mockResolvedValue(null),
        update: vi.fn(),
        create: vi.fn(({ data }) => Promise.resolve({ id: `${data.periodType}-usage`, ...data })),
      },
    };
    prisma.$transaction.mockImplementationOnce((callback) => callback(tx));

    const result = await claimAiUsage('user-1', 'report', new Date('2026-06-04T10:00:00.000Z'));

    expect(tx.aiUsage.findUnique).toHaveBeenCalledTimes(2);
    expect(tx.aiUsage.create).toHaveBeenCalledTimes(2);
    expect(tx.aiUsage.update).not.toHaveBeenCalled();
    expect(result).toEqual({
      allowed: true,
      usageKind: 'report',
      limit: 5,
      used: 1,
      remaining: 4,
      resetAt: '2026-06-05T00:00:00.000Z',
      windows: [
        {
          periodType: 'day',
          limit: 5,
          used: 1,
          remaining: 4,
          resetAt: '2026-06-05T00:00:00.000Z',
        },
        {
          periodType: 'month',
          limit: 50,
          used: 1,
          remaining: 49,
          resetAt: '2026-07-01T00:00:00.000Z',
        },
      ],
    });
  });

  it('blocks a user that has exhausted the daily limit', async () => {
    process.env.AI_REPORT_DAILY_LIMIT = '2';
    process.env.AI_REPORT_MONTHLY_LIMIT = '10';
    const tx = {
      aiUsage: {
        findUnique: vi.fn(({ where }) => {
          const periodType = where.userId_usageKind_periodType_periodStart.periodType;
          return Promise.resolve({
            id: `${periodType}-usage`,
            userId: 'user-1',
            usageKind: 'report',
            periodType,
            periodStart:
              periodType === 'day'
                ? new Date('2026-06-04T00:00:00.000Z')
                : new Date('2026-06-01T00:00:00.000Z'),
            count: periodType === 'day' ? 2 : 3,
          });
        }),
        update: vi.fn(),
        create: vi.fn(),
      },
    };
    prisma.$transaction.mockImplementationOnce((callback) => callback(tx));

    const result = await claimAiUsage('user-1', 'report', new Date('2026-06-04T10:00:00.000Z'));

    expect(result.allowed).toBe(false);
    expect(result.usageKind).toBe('report');
    expect(result.limit).toBe(2);
    expect(result.used).toBe(2);
    expect(result.remaining).toBe(0);
    expect(result.resetAt).toBe('2026-06-05T00:00:00.000Z');
    expect(tx.aiUsage.update).not.toHaveBeenCalled();
    expect(tx.aiUsage.create).not.toHaveBeenCalled();
  });

  it('blocks a user that has exhausted the monthly limit even when the day still has room', async () => {
    process.env.AI_REPORT_DAILY_LIMIT = '5';
    process.env.AI_REPORT_MONTHLY_LIMIT = '3';
    const tx = {
      aiUsage: {
        findUnique: vi.fn(({ where }) => {
          const periodType = where.userId_usageKind_periodType_periodStart.periodType;
          return Promise.resolve({
            id: `${periodType}-usage`,
            userId: 'user-1',
            usageKind: 'report',
            periodType,
            periodStart:
              periodType === 'day'
                ? new Date('2026-06-04T00:00:00.000Z')
                : new Date('2026-06-01T00:00:00.000Z'),
            count: periodType === 'day' ? 1 : 3,
          });
        }),
        update: vi.fn(),
        create: vi.fn(),
      },
    };
    prisma.$transaction.mockImplementationOnce((callback) => callback(tx));

    const result = await claimAiUsage('user-1', 'report', new Date('2026-06-04T10:00:00.000Z'));

    expect(result.allowed).toBe(false);
    expect(result.limit).toBe(3);
    expect(result.used).toBe(3);
    expect(result.remaining).toBe(0);
    expect(result.resetAt).toBe('2026-07-01T00:00:00.000Z');
    expect(result.windows).toEqual([
      {
        periodType: 'day',
        limit: 5,
        used: 1,
        remaining: 4,
        resetAt: '2026-06-05T00:00:00.000Z',
      },
      {
        periodType: 'month',
        limit: 3,
        used: 3,
        remaining: 0,
        resetAt: '2026-07-01T00:00:00.000Z',
      },
    ]);
    expect(tx.aiUsage.update).not.toHaveBeenCalled();
    expect(tx.aiUsage.create).not.toHaveBeenCalled();
  });
});
