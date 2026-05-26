import { describe, expect, it } from 'vitest';
import { getLeaseStatus, getLeasesExpiringWithin, type LeaseWithContext } from '../../../../models/domain/leaseModel';

describe('leaseModel', () => {
  const asOf = new Date('2026-01-01T00:00:00.000Z');

  it('marks leases ending within the alert window as expiring soon', () => {
    expect(
      getLeaseStatus(
        {
          id: 'lease-1',
          tenantName: 'Tenant',
          startDate: '2025-01-01',
          endDate: '2026-03-01',
          monthlyRent: 5000,
          currency: 'NIS',
        },
        asOf,
        90,
      ),
    ).toBe('expiring_soon');
  });

  it('returns only lease alerts inside the configured window', () => {
    const leases: LeaseWithContext[] = [
      {
        assetId: 'asset-1',
        assetName: 'Shop Center',
        unitId: 'unit-1',
        unitName: 'Shop 1',
        lease: {
          id: 'lease-soon',
          tenantName: 'Tenant A',
          endDate: '2026-02-01',
          monthlyRent: 5000,
          currency: 'NIS',
        },
      },
      {
        assetId: 'asset-1',
        assetName: 'Shop Center',
        unitId: 'unit-2',
        unitName: 'Shop 2',
        lease: {
          id: 'lease-later',
          tenantName: 'Tenant B',
          endDate: '2026-08-01',
          monthlyRent: 6000,
          currency: 'NIS',
        },
      },
    ];

    const alerts = getLeasesExpiringWithin(leases, asOf, 90);

    expect(alerts).toHaveLength(1);
    expect(alerts[0].lease.id).toBe('lease-soon');
    expect(alerts[0].daysRemaining).toBe(31);
  });
});
