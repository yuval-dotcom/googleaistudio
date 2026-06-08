import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../server/db/prisma.js', () => ({
  prisma: {
    potentialDeal: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    asset: {
      findMany: vi.fn(),
    },
    dealReport: {
      create: vi.fn(),
    },
  },
}));

vi.mock('../../../server/services/aiUsageService.js', async () => {
  const actual = await vi.importActual('../../../server/services/aiUsageService.js');
  return {
    ...actual,
    claimAiUsage: vi.fn(),
  };
});

vi.mock('../../../server/services/marketResearchService.js', () => ({
  researchMarketForDeal: vi.fn(),
}));

import { prisma } from '../../../server/db/prisma.js';
import { claimAiUsage } from '../../../server/services/aiUsageService.js';
import { researchMarketForDeal } from '../../../server/services/marketResearchService.js';
import {
  DealQuotaExceededError,
  createDeal,
  createDealReport,
  listDeals,
} from '../../../server/services/dealService.ts';

function makeQuota(overrides = {}) {
  return {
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
    ...overrides,
  };
}

function makeDeal(overrides = {}) {
  return {
    id: 'deal-1',
    userId: 'user-1',
    name: 'Berlin Office',
    location: 'Berlin',
    country: 'DE',
    city: 'Berlin',
    address: '10 Private Street',
    currency: 'EUR',
    assetType: 'COMMERCIAL',
    purchasePrice: 1_000_000,
    equityAmount: 300_000,
    loanAmount: 700_000,
    interestRate: 5,
    holdYears: 5,
    amortizationYears: 25,
    annualDebtService: null,
    expectedRent: 90_000,
    expectedOccupancy: 0.95,
    operatingExpenses: 20_000,
    acquisitionCosts: 30_000,
    saleCosts: 25_000,
    capexReserve: 5_000,
    rentGrowthRate: 2,
    expenseGrowthRate: 2,
    exitCapRate: 6,
    terminalValue: null,
    incomeTaxRate: 25,
    purchaseExchangeRate: 3.8,
    currentExchangeRate: 3.5,
    createdAt: new Date('2026-06-01T00:00:00.000Z'),
    updatedAt: new Date('2026-06-01T00:00:00.000Z'),
    ...overrides,
  } as any;
}

describe('dealService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.GEMINI_API_KEY;
  });

  it('scopes deal listing to the current user', async () => {
    (prisma.potentialDeal.findMany as any).mockResolvedValue([makeDeal()]);

    const rows = await listDeals({ userId: 'user-1', role: 'USER' as any });

    expect(prisma.potentialDeal.findMany).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      orderBy: { createdAt: 'desc' },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].metrics.noi).toBe(60_500);
  });

  it('lets admins list deals without user scoping', async () => {
    (prisma.potentialDeal.findMany as any).mockResolvedValue([]);

    await listDeals({ userId: 'admin-1', role: 'ADMIN' as any });

    expect(prisma.potentialDeal.findMany).toHaveBeenCalledWith({
      where: {},
      orderBy: { createdAt: 'desc' },
    });
  });

  it('creates deals under the authenticated user id and normalizes location defaults', async () => {
    (prisma.potentialDeal.create as any).mockResolvedValue(makeDeal({ userId: 'user-2', country: 'IL', currency: 'NIS' }));

    await createDeal(
      {
        name: 'Local Shop',
        assetType: 'shop',
        purchasePrice: '1000000',
        equityAmount: '250000',
        country: 'ישראל',
        currency: 'nis',
      },
      'user-2',
    );

    expect(prisma.potentialDeal.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-2',
        name: 'Local Shop',
        assetType: 'COMMERCIAL',
        country: 'IL',
        currency: 'NIS',
        purchasePrice: 1_000_000,
        equityAmount: 250_000,
      }),
    });
  });

  it('does not claim quota or create a report for a deal outside the user scope', async () => {
    (prisma.potentialDeal.findFirst as any).mockResolvedValue(null);

    const result = await createDealReport(
      'deal-1',
      { privacyMode: 'anonymous', includeMarketResearch: true },
      { userId: 'user-2', role: 'USER' as any },
    );

    expect(result).toBeNull();
    expect(prisma.potentialDeal.findFirst).toHaveBeenCalledWith({
      where: { id: 'deal-1', userId: 'user-2' },
    });
    expect(claimAiUsage).not.toHaveBeenCalled();
    expect(researchMarketForDeal).not.toHaveBeenCalled();
    expect(prisma.dealReport.create).not.toHaveBeenCalled();
  });

  it('returns a quota error before report generation when the report limit is exhausted', async () => {
    (prisma.potentialDeal.findFirst as any).mockResolvedValue(makeDeal());
    (claimAiUsage as any).mockResolvedValue(makeQuota({ allowed: false, remaining: 0, used: 5 }));

    await expect(
      createDealReport(
        'deal-1',
        { privacyMode: 'anonymous', includeMarketResearch: true },
        { userId: 'user-1', role: 'USER' as any },
      ),
    ).rejects.toBeInstanceOf(DealQuotaExceededError);

    expect(claimAiUsage).toHaveBeenCalledWith('user-1', 'report');
    expect(researchMarketForDeal).not.toHaveBeenCalled();
    expect(prisma.dealReport.create).not.toHaveBeenCalled();
  });

  it('creates a sourced report and stores calculated metrics separately from AI research', async () => {
    const savedDate = new Date('2026-06-04T10:00:00.000Z');
    (prisma.potentialDeal.findFirst as any).mockResolvedValue(makeDeal());
    (prisma.asset.findMany as any).mockResolvedValue([
      {
        id: 'asset-1',
        userId: 'user-1',
        country: 'DE',
        type: 'COMMERCIAL',
        purchasePrice: 800_000,
        currentValue: 900_000,
        transactions: [{ type: 'INCOME', amount: 70_000 }, { type: 'EXPENSE', amount: 15_000 }],
        loans: [{ currentBalance: 400_000, monthlyPayment: 2_500 }],
        units: [],
      },
    ]);
    (claimAiUsage as any).mockResolvedValue(makeQuota());
    (researchMarketForDeal as any).mockResolvedValue({
      status: 'verified',
      text: 'Grounded market note.',
      sources: [{ title: 'Market report', uri: 'https://example.com/report' }],
      queries: ['Berlin commercial real estate cap rates'],
      privacyMode: 'anonymous',
      checkedAt: '2026-06-04T10:00:00.000Z',
    });
    (prisma.dealReport.create as any).mockResolvedValue({
      id: 'report-1',
      dealId: 'deal-1',
      userId: 'user-1',
      createdAt: savedDate,
    });

    const report = await createDealReport(
      'deal-1',
      { privacyMode: 'anonymous', includeMarketResearch: true },
      { userId: 'user-1', role: 'USER' as any },
    );

    expect(researchMarketForDeal).toHaveBeenCalledWith(
      expect.objectContaining({
        deal: expect.objectContaining({ id: 'deal-1', address: '10 Private Street' }),
        privacyMode: 'anonymous',
      }),
    );
    expect(prisma.dealReport.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        dealId: 'deal-1',
        userId: 'user-1',
        privacyMode: 'anonymous',
        includeMarketResearch: true,
        numericMetrics: expect.objectContaining({ noi: 60_500 }),
        portfolioComparison: expect.objectContaining({
          matchingAssets: 1,
          averageCapRate: expect.any(Number),
        }),
        marketResearch: expect.objectContaining({ status: 'verified' }),
        sources: [{ title: 'Market report', uri: 'https://example.com/report' }],
        usageQuota: expect.objectContaining({ usageKind: 'report' }),
      }),
    });
    expect(report).toMatchObject({
      id: 'report-1',
      dealId: 'deal-1',
      privacyMode: 'anonymous',
      numericMetrics: expect.objectContaining({ noi: 60_500 }),
      marketResearch: expect.objectContaining({ status: 'verified' }),
      sources: [{ title: 'Market report', uri: 'https://example.com/report' }],
    });
  });
});
