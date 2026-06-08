import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../server/services/dealService.js', () => {
  class DealQuotaExceededError extends Error {
    quota: unknown;

    constructor(quota: unknown) {
      super('AI_REPORT_LIMIT_REACHED');
      this.quota = quota;
    }
  }

  return {
    DealQuotaExceededError,
    listDeals: vi.fn(),
    getDealById: vi.fn(),
    createDeal: vi.fn(),
    createDealReport: vi.fn(),
  };
});

vi.mock('../../../server/services/aiUsageService.js', () => ({
  toQuotaResponse: vi.fn((quota) => quota),
}));

import * as dealService from '../../../server/services/dealService.js';
import { createReport } from '../../../server/controllers/dealController.ts';

function makeRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
}

describe('dealController.createReport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires authentication before creating a report', async () => {
    const req = { params: { id: 'deal-1' }, body: {} } as any;
    const res = makeRes();
    const next = vi.fn();

    await createReport(req, res as any, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Authentication required' });
    expect(dealService.createDealReport).not.toHaveBeenCalled();
  });

  it('returns 404 when the deal is outside the user scope', async () => {
    (dealService.createDealReport as any).mockResolvedValue(null);
    const req = {
      userId: 'user-1',
      userRole: 'USER',
      params: { id: 'deal-1' },
      body: { privacyMode: 'anonymous', includeMarketResearch: true },
    } as any;
    const res = makeRes();
    const next = vi.fn();

    await createReport(req, res as any, next);

    expect(dealService.createDealReport).toHaveBeenCalledWith(
      'deal-1',
      { privacyMode: 'anonymous', includeMarketResearch: true },
      { userId: 'user-1', role: 'USER' },
    );
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Deal not found' });
  });

  it('returns 201 with the generated report', async () => {
    const report = { id: 'report-1', dealId: 'deal-1' };
    (dealService.createDealReport as any).mockResolvedValue(report);
    const req = {
      userId: 'user-1',
      userRole: 'USER',
      params: { id: 'deal-1' },
      body: { privacyMode: 'anonymous' },
    } as any;
    const res = makeRes();
    const next = vi.fn();

    await createReport(req, res as any, next);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(report);
  });

  it('returns 429 with quota details when the report limit is exhausted', async () => {
    const quota = {
      allowed: false,
      usageKind: 'report',
      limit: 5,
      used: 5,
      remaining: 0,
      resetAt: '2026-06-05T00:00:00.000Z',
      windows: [],
    };
    (dealService.createDealReport as any).mockRejectedValue(
      new dealService.DealQuotaExceededError(quota),
    );
    const req = {
      userId: 'user-1',
      userRole: 'USER',
      params: { id: 'deal-1' },
      body: { privacyMode: 'anonymous' },
    } as any;
    const res = makeRes();
    const next = vi.fn();

    await createReport(req, res as any, next);

    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Daily or monthly AI report limit reached.',
      quota,
    });
    expect(next).not.toHaveBeenCalled();
  });
});
