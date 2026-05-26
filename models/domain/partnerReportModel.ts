import type { DomainAsset } from './assetModel';
import { type ExpiringLeaseAlert, getLeasesExpiringWithin, type LeaseWithContext } from './leaseModel';
import type { CompanyEntity } from './ownershipModel';
import { resolveEffectiveOwnership } from './ownershipModel';
import { type DomainTransaction, isExpenseKind, splitTransactionByOwnership } from './transactionModel';

export interface PartnerAssetReportRow {
  assetId: string;
  assetName: string;
  country: DomainAsset['country'];
  status: DomainAsset['status'];
  ownershipPercentage: number;
  estimatedValueShare: number;
}

export interface PartnerReport {
  partnerId: string;
  assets: PartnerAssetReportRow[];
  totals: {
    assetCount: number;
    activeAssetCount: number;
    underConstructionCount: number;
    estimatedValueShare: number;
    income: number;
    expenses: number;
    netOperatingCashFlow: number;
    reimbursementDueToPartner: number;
    reimbursementPartnerOwes: number;
  };
  upcomingLeaseAlerts: ExpiringLeaseAlert[];
}

export interface PartnerReportInput {
  partnerId: string;
  assets: DomainAsset[];
  companies: CompanyEntity[];
  transactions: DomainTransaction[];
  asOf?: Date;
  leaseAlertDays?: number;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function leaseContextsForAsset(asset: DomainAsset): LeaseWithContext[] {
  return asset.units.flatMap((unit) =>
    unit.leases.map((lease) => ({
      assetId: asset.id,
      assetName: asset.name,
      unitId: unit.id,
      unitName: unit.name,
      lease,
    })),
  );
}

export function buildPartnerReport(input: PartnerReportInput): PartnerReport {
  const asOf = input.asOf ?? new Date();
  const leaseAlertDays = input.leaseAlertDays ?? 90;
  const visibleAssets = new Map<string, PartnerAssetReportRow>();
  const ownershipByAsset = new Map<string, ReturnType<typeof resolveEffectiveOwnership>>();

  for (const asset of input.assets) {
    const ownership = resolveEffectiveOwnership(asset.ownership, input.companies);
    ownershipByAsset.set(asset.id, ownership);
    const partnerShare = ownership.shares.find((share) => share.partnerId === input.partnerId)?.percentage ?? 0;
    if (partnerShare <= 0) continue;

    visibleAssets.set(asset.id, {
      assetId: asset.id,
      assetName: asset.name,
      country: asset.country,
      status: asset.status,
      ownershipPercentage: partnerShare,
      estimatedValueShare: roundMoney(((asset.estimatedValue ?? 0) * partnerShare) / 100),
    });
  }

  let income = 0;
  let expenses = 0;
  let reimbursementDueToPartner = 0;
  let reimbursementPartnerOwes = 0;

  for (const transaction of input.transactions) {
    if (!visibleAssets.has(transaction.assetId)) continue;
    const ownership = ownershipByAsset.get(transaction.assetId);
    if (!ownership) continue;

    const partnerShare = splitTransactionByOwnership(transaction, ownership.shares).find(
      (share) => share.partnerId === input.partnerId,
    );
    if (!partnerShare) continue;

    if (isExpenseKind(transaction.kind)) {
      expenses += Math.abs(partnerShare.amount);
      if (partnerShare.reimbursementAmount > 0) {
        reimbursementDueToPartner += partnerShare.reimbursementAmount;
      } else {
        reimbursementPartnerOwes += Math.abs(partnerShare.reimbursementAmount);
      }
    } else {
      income += partnerShare.amount;
    }
  }

  const reportAssets = Array.from(visibleAssets.values()).sort((a, b) => a.assetName.localeCompare(b.assetName));
  const upcomingLeaseAlerts = getLeasesExpiringWithin(
    input.assets.filter((asset) => visibleAssets.has(asset.id)).flatMap(leaseContextsForAsset),
    asOf,
    leaseAlertDays,
  );

  return {
    partnerId: input.partnerId,
    assets: reportAssets,
    totals: {
      assetCount: reportAssets.length,
      activeAssetCount: reportAssets.filter((asset) => asset.status === 'active').length,
      underConstructionCount: reportAssets.filter((asset) => asset.status === 'under_construction').length,
      estimatedValueShare: roundMoney(reportAssets.reduce((sum, asset) => sum + asset.estimatedValueShare, 0)),
      income: roundMoney(income),
      expenses: roundMoney(expenses),
      netOperatingCashFlow: roundMoney(income - expenses),
      reimbursementDueToPartner: roundMoney(reimbursementDueToPartner),
      reimbursementPartnerOwes: roundMoney(reimbursementPartnerOwes),
    },
    upcomingLeaseAlerts,
  };
}
