import type { DomainLease } from './leaseModel';
import type { OwnershipEntry } from './ownershipModel';

export type SupportedCountry = 'IL' | 'US' | 'DE';
export type DomainCurrencyCode = 'NIS' | 'USD' | 'EUR';
export type DomainAssetStatus = 'active' | 'under_construction' | 'vacant' | 'sold';
export type DomainAssetType = 'residential' | 'commercial' | 'shop' | 'office' | 'logistics' | 'land' | 'mixed_use';
export type DomainUnitStatus = 'leased' | 'vacant' | 'under_construction';

export interface DomainUnit {
  id: string;
  name: string;
  status: DomainUnitStatus;
  leases: DomainLease[];
}

export interface AssetTaxProfile {
  country: SupportedCountry;
  taxRatePercent: number;
  lossCarryForward: number;
  notes?: string;
}

export interface DomainAsset {
  id: string;
  name: string;
  country: SupportedCountry;
  currency: DomainCurrencyCode;
  type: DomainAssetType;
  status: DomainAssetStatus;
  ownership: OwnershipEntry[];
  units: DomainUnit[];
  estimatedValue?: number;
  taxProfile?: AssetTaxProfile;
}

export function isIncomeProducingAsset(asset: DomainAsset): boolean {
  return asset.status === 'active' || asset.status === 'vacant';
}

export function getActiveLeases(asset: DomainAsset, asOf = new Date()): DomainLease[] {
  const now = new Date(asOf).getTime();
  return asset.units.flatMap((unit) =>
    unit.leases.filter((lease) => {
      const startsAt = lease.startDate ? new Date(lease.startDate).getTime() : Number.NEGATIVE_INFINITY;
      const endsAt = new Date(lease.endDate).getTime();
      return startsAt <= now && endsAt >= now;
    }),
  );
}
