import { prisma } from '../db/prisma.js';

export const DEFAULT_AI_DAILY_LIMIT = 20;
export const DEFAULT_AI_MONTHLY_LIMIT = 300;
export const DEFAULT_AI_REPORT_DAILY_LIMIT = 5;
export const DEFAULT_AI_REPORT_MONTHLY_LIMIT = 50;

export type AiUsageKind = 'chat' | 'report';
export type AiUsagePeriodType = 'day' | 'month';

export interface AiQuotaWindowResult {
  periodType: AiUsagePeriodType;
  limit: number | null;
  used: number;
  remaining: number | null;
  resetAt: string;
}

export interface AiQuotaResult {
  allowed: boolean;
  usageKind: AiUsageKind;
  limit: number | null;
  used: number;
  remaining: number | null;
  resetAt: string;
  windows: AiQuotaWindowResult[];
}

function readLimit(keys: string[], fallback: number): number {
  const raw = keys.map((key) => process.env[key]).find((value) => value != null && value.trim() !== '');
  if (raw == null) return fallback;

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;

  return Math.max(0, parsed);
}

export function getAiDailyLimit(): number {
  return readLimit(['AI_CHAT_DAILY_LIMIT', 'AI_DAILY_LIMIT'], DEFAULT_AI_DAILY_LIMIT);
}

export function getAiLimit(kind: AiUsageKind, periodType: AiUsagePeriodType): number {
  if (kind === 'report') {
    return periodType === 'day'
      ? readLimit(['AI_REPORT_DAILY_LIMIT'], DEFAULT_AI_REPORT_DAILY_LIMIT)
      : readLimit(['AI_REPORT_MONTHLY_LIMIT'], DEFAULT_AI_REPORT_MONTHLY_LIMIT);
  }

  return periodType === 'day'
    ? getAiDailyLimit()
    : readLimit(['AI_CHAT_MONTHLY_LIMIT'], DEFAULT_AI_MONTHLY_LIMIT);
}

export function getUtcDayStart(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function getUtcMonthStart(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function getNextUtcDayStart(date = new Date()): Date {
  const start = getUtcDayStart(date);
  start.setUTCDate(start.getUTCDate() + 1);
  return start;
}

function getNextUtcMonthStart(date = new Date()): Date {
  const start = getUtcMonthStart(date);
  start.setUTCMonth(start.getUTCMonth() + 1);
  return start;
}

function getPeriodStart(periodType: AiUsagePeriodType, now: Date): Date {
  return periodType === 'day' ? getUtcDayStart(now) : getUtcMonthStart(now);
}

function getResetAt(periodType: AiUsagePeriodType, now: Date): string {
  return (periodType === 'day' ? getNextUtcDayStart(now) : getNextUtcMonthStart(now)).toISOString();
}

function summarizeQuota(kind: AiUsageKind, windows: AiQuotaWindowResult[], allowed: boolean): AiQuotaResult {
  const activeWindows = windows.filter((window) => window.limit != null);
  const tightest = activeWindows.reduce<AiQuotaWindowResult | null>((current, window) => {
    if (!current) return window;
    if ((window.remaining ?? Number.POSITIVE_INFINITY) < (current.remaining ?? Number.POSITIVE_INFINITY)) {
      return window;
    }
    return current;
  }, null);

  return {
    allowed,
    usageKind: kind,
    limit: tightest?.limit ?? null,
    used: tightest?.used ?? 0,
    remaining: tightest?.remaining ?? null,
    resetAt: tightest?.resetAt ?? getNextUtcDayStart().toISOString(),
    windows,
  };
}

export async function claimAiUsage(
  userId: string,
  usageKind: AiUsageKind,
  now = new Date(),
): Promise<AiQuotaResult> {
  const windows = (['day', 'month'] as const).map((periodType) => ({
    periodType,
    limit: getAiLimit(usageKind, periodType),
    periodStart: getPeriodStart(periodType, now),
    resetAt: getResetAt(periodType, now),
  }));
  const activeWindows = windows.filter((window) => window.limit > 0);

  if (activeWindows.length === 0) {
    return summarizeQuota(
      usageKind,
      windows.map((window) => ({
        periodType: window.periodType,
        limit: null,
        used: 0,
        remaining: null,
        resetAt: window.resetAt,
      })),
      true,
    );
  }

  return prisma.$transaction(async (tx) => {
    const existingByPeriod = await Promise.all(
      activeWindows.map(async (window) => ({
        window,
        existing: await tx.aiUsage.findUnique({
          where: {
            userId_usageKind_periodType_periodStart: {
              userId,
              usageKind,
              periodType: window.periodType,
              periodStart: window.periodStart,
            },
          },
        }),
      })),
    );

    const exhausted = existingByPeriod.find(
      ({ window, existing }) => existing && existing.count >= window.limit,
    );
    if (exhausted) {
      const quotaWindows = windows.map<AiQuotaWindowResult>((window) => {
        const match = existingByPeriod.find((item) => item.window.periodType === window.periodType);
        const used = match?.existing?.count ?? 0;
        const limit = window.limit > 0 ? window.limit : null;
        return {
          periodType: window.periodType,
          limit,
          used,
          remaining: limit == null ? null : Math.max(limit - used, 0),
          resetAt: window.resetAt,
        };
      });
      return summarizeQuota(usageKind, quotaWindows, false);
    }

    const updatedByPeriod = await Promise.all(
      existingByPeriod.map(async ({ window, existing }) => {
        const usage = existing
          ? await tx.aiUsage.update({
              where: { id: existing.id },
              data: { count: { increment: 1 } },
            })
          : await tx.aiUsage.create({
              data: {
                userId,
                usageKind,
                periodType: window.periodType,
                periodStart: window.periodStart,
                count: 1,
              },
            });
        return { window, usage };
      }),
    );

    const quotaWindows = windows.map<AiQuotaWindowResult>((window) => {
      const updated = updatedByPeriod.find((item) => item.window.periodType === window.periodType);
      const limit = window.limit > 0 ? window.limit : null;
      const used = updated?.usage.count ?? 0;
      return {
        periodType: window.periodType,
        limit,
        used,
        remaining: limit == null ? null : Math.max(limit - used, 0),
        resetAt: window.resetAt,
      };
    });

    return summarizeQuota(usageKind, quotaWindows, true);
  });
}

export async function claimAiInteraction(userId: string, now = new Date()): Promise<AiQuotaResult> {
  return claimAiUsage(userId, 'chat', now);
}

export function toQuotaResponse(quota: AiQuotaResult) {
  return {
    allowed: quota.allowed,
    usageKind: quota.usageKind,
    limit: quota.limit,
    used: quota.used,
    remaining: quota.remaining,
    resetAt: quota.resetAt,
    windows: quota.windows,
  };
}
