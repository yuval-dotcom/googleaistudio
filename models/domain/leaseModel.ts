export type LeaseStatus = 'future' | 'active' | 'expiring_soon' | 'expired';

export interface DomainLease {
  id: string;
  tenantName: string;
  startDate?: string;
  endDate: string;
  monthlyRent: number;
  currency: 'NIS' | 'USD' | 'EUR';
  documentId?: string;
}

export interface LeaseWithContext {
  assetId: string;
  assetName: string;
  unitId: string;
  unitName: string;
  lease: DomainLease;
}

export interface ExpiringLeaseAlert extends LeaseWithContext {
  daysRemaining: number;
  status: LeaseStatus;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function daysUntil(date: string, asOf = new Date()): number {
  const end = new Date(date).getTime();
  const start = new Date(asOf).getTime();
  return Math.ceil((end - start) / MS_PER_DAY);
}

export function getLeaseStatus(lease: DomainLease, asOf = new Date(), alertWindowDays = 90): LeaseStatus {
  if (lease.startDate && new Date(lease.startDate).getTime() > new Date(asOf).getTime()) {
    return 'future';
  }

  const remaining = daysUntil(lease.endDate, asOf);
  if (remaining < 0) return 'expired';
  if (remaining <= alertWindowDays) return 'expiring_soon';
  return 'active';
}

export function getLeasesExpiringWithin(
  leases: LeaseWithContext[],
  asOf = new Date(),
  alertWindowDays = 90,
): ExpiringLeaseAlert[] {
  return leases
    .map((leaseContext) => {
      const status = getLeaseStatus(leaseContext.lease, asOf, alertWindowDays);
      return {
        ...leaseContext,
        daysRemaining: daysUntil(leaseContext.lease.endDate, asOf),
        status,
      };
    })
    .filter((alert) => alert.status === 'expiring_soon')
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
}
