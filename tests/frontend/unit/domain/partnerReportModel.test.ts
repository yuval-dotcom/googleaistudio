import { describe, expect, it } from 'vitest';
import { buildPartnerReport } from '../../../../models/domain/partnerReportModel';
import type { DomainAsset } from '../../../../models/domain/assetModel';
import type { CompanyEntity } from '../../../../models/domain/ownershipModel';
import type { DomainTransaction } from '../../../../models/domain/transactionModel';

describe('partnerReportModel', () => {
  const companies: CompanyEntity[] = [
    {
      id: 'company-a',
      name: 'Family Holdings',
      owners: [
        { partnerId: 'yuval', percentage: 50 },
        { partnerId: 'partner-1', percentage: 50 },
      ],
    },
  ];

  const assets: DomainAsset[] = [
    {
      id: 'asset-1',
      name: 'Commercial Building',
      country: 'IL',
      currency: 'NIS',
      type: 'commercial',
      status: 'active',
      estimatedValue: 1_000_000,
      ownership: [
        { ownerType: 'company', ownerId: 'company-a', percentage: 40 },
        { ownerType: 'partner', ownerId: 'partner-2', percentage: 60 },
      ],
      units: [
        {
          id: 'unit-1',
          name: 'Shop 1',
          status: 'leased',
          leases: [
            {
              id: 'lease-1',
              tenantName: 'Tenant A',
              startDate: '2025-01-01',
              endDate: '2026-02-01',
              monthlyRent: 5000,
              currency: 'NIS',
            },
          ],
        },
      ],
    },
    {
      id: 'asset-2',
      name: 'Construction Site',
      country: 'DE',
      currency: 'EUR',
      type: 'residential',
      status: 'under_construction',
      estimatedValue: 500_000,
      ownership: [{ ownerType: 'partner', ownerId: 'yuval', percentage: 100 }],
      units: [],
    },
  ];

  const transactions: DomainTransaction[] = [
    {
      id: 'income-1',
      assetId: 'asset-1',
      date: '2026-01-01',
      amount: 10_000,
      currency: 'NIS',
      kind: 'income',
    },
    {
      id: 'expense-1',
      assetId: 'asset-1',
      date: '2026-01-02',
      amount: 1_000,
      currency: 'NIS',
      kind: 'operating_expense',
      paidByPartnerId: 'yuval',
    },
  ];

  it('builds a partner report across direct and company ownership', () => {
    const report = buildPartnerReport({
      partnerId: 'yuval',
      assets,
      companies,
      transactions,
      asOf: new Date('2026-01-01T00:00:00.000Z'),
    });

    expect(report.assets).toEqual([
      {
        assetId: 'asset-1',
        assetName: 'Commercial Building',
        country: 'IL',
        status: 'active',
        ownershipPercentage: 20,
        estimatedValueShare: 200_000,
      },
      {
        assetId: 'asset-2',
        assetName: 'Construction Site',
        country: 'DE',
        status: 'under_construction',
        ownershipPercentage: 100,
        estimatedValueShare: 500_000,
      },
    ]);
    expect(report.totals.assetCount).toBe(2);
    expect(report.totals.underConstructionCount).toBe(1);
    expect(report.totals.income).toBe(2_000);
    expect(report.totals.expenses).toBe(200);
    expect(report.totals.reimbursementDueToPartner).toBe(800);
    expect(report.upcomingLeaseAlerts).toHaveLength(1);
  });
});
