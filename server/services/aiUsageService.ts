import { prisma } from '../db/prisma.js';

export const DEFAULT_AI_DAILY_LIMIT = 20;

export interface AiQuotaResult {
  allowed: boolean;
  limit: number | null;
  used: number;
  remaining: number | null;
  resetAt: string;
}

export function getAiDailyLimit(): number {
  const raw = process.env.AI_DAILY_LIMIT;
  if (raw == null || raw.trim() === '') return DEFAULT_AI_DAILY_LIMIT;

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_AI_DAILY_LIMIT;

  return Math.max(0, parsed);
}

export function getUtcDayStart(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function getNextUtcDayStart(date = new Date()): Date {
  const start = getUtcDayStart(date);
  start.setUTCDate(start.getUTCDate() + 1);
  return start;
}

export async function claimAiInteraction(userId: string, now = new Date()): Promise<AiQuotaResult> {
  const limit = getAiDailyLimit();
  const resetAt = getNextUtcDayStart(now).toISOString();

  if (limit <= 0) {
    return {
      allowed: true,
      limit: null,
      used: 0,
      remaining: null,
      resetAt,
    };
  }

  const periodStart = getUtcDayStart(now);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.aiUsage.findUnique({
      where: {
        userId_periodStart: {
          userId,
          periodStart,
        },
      },
    });

    if (existing && existing.count >= limit) {
      return {
        allowed: false,
        limit,
        used: existing.count,
        remaining: 0,
        resetAt,
      };
    }

    const usage = existing
      ? await tx.aiUsage.update({
          where: { id: existing.id },
          data: { count: { increment: 1 } },
        })
      : await tx.aiUsage.create({
          data: {
            userId,
            periodStart,
            count: 1,
          },
        });

    return {
      allowed: true,
      limit,
      used: usage.count,
      remaining: Math.max(limit - usage.count, 0),
      resetAt,
    };
  });
}
