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
  claimAiInteraction,
  getAiDailyLimit,
  getUtcDayStart,
} from '../../../server/services/aiUsageService.js';

describe('aiUsageService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AI_DAILY_LIMIT;
  });

  it('uses a default daily limit of 20 interactions', () => {
    expect(DEFAULT_AI_DAILY_LIMIT).toBe(20);
    expect(getAiDailyLimit()).toBe(20);
  });

  it('allows overriding the daily limit with AI_DAILY_LIMIT', () => {
    process.env.AI_DAILY_LIMIT = '7';
    expect(getAiDailyLimit()).toBe(7);
  });

  it('uses UTC day boundaries for usage windows', () => {
    const start = getUtcDayStart(new Date('2026-06-04T18:30:00.000Z'));
    expect(start.toISOString()).toBe('2026-06-04T00:00:00.000Z');
  });

  it('does not touch the database when the limit is disabled', async () => {
    process.env.AI_DAILY_LIMIT = '0';

    const result = await claimAiInteraction('user-1', new Date('2026-06-04T10:00:00.000Z'));

    expect(result.allowed).toBe(true);
    expect(result.limit).toBeNull();
    expect(result.remaining).toBeNull();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('blocks a user that has exhausted the daily limit', async () => {
    process.env.AI_DAILY_LIMIT = '2';
    const tx = {
      aiUsage: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'usage-1',
          userId: 'user-1',
          periodStart: new Date('2026-06-04T00:00:00.000Z'),
          count: 2,
        }),
        update: vi.fn(),
        create: vi.fn(),
      },
    };
    prisma.$transaction.mockImplementationOnce((callback) => callback(tx));

    const result = await claimAiInteraction('user-1', new Date('2026-06-04T10:00:00.000Z'));

    expect(result).toEqual({
      allowed: false,
      limit: 2,
      used: 2,
      remaining: 0,
      resetAt: '2026-06-05T00:00:00.000Z',
    });
    expect(tx.aiUsage.update).not.toHaveBeenCalled();
    expect(tx.aiUsage.create).not.toHaveBeenCalled();
  });
});
