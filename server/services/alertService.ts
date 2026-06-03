import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

type AlertAsset = Prisma.AssetGetPayload<{
  include: {
    units: { include: { contracts: true } };
    transactions: true;
  };
}>;

type AlertSeverity = 'high' | 'medium' | 'low';

type LeaseExpiryAlert = {
  type: 'LEASE_EXPIRY';
  severity: AlertSeverity;
  assetId: string;
  unitId: string;
  contractId: string;
  address: string;
  unitName: string;
  tenantName: string | null;
  expiryDate: string;
  daysRemaining: number;
};

type PaymentDelayAlert = {
  type: 'POSSIBLE_PAYMENT_DELAY';
  severity: 'medium';
  assetId: string;
  address: string;
  message: string;
};

export type PortfolioAlert = LeaseExpiryAlert | PaymentDelayAlert;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

function getLeaseSeverity(endDate: Date, in30Days: Date, in60Days: Date, in90Days: Date) {
  if (endDate <= in30Days) {
    return 'high';
  }
  if (endDate <= in60Days) {
    return 'medium';
  }
  if (endDate <= in90Days) {
    return 'low';
  }
  return null;
}

function createLeaseAlerts(asset: AlertAsset, now: Date): LeaseExpiryAlert[] {
  const in90Days = new Date(now.getTime() + 90 * MS_PER_DAY);
  const in60Days = new Date(now.getTime() + 60 * MS_PER_DAY);
  const in30Days = new Date(now.getTime() + 30 * MS_PER_DAY);
  const address = asset.address || asset.name;
  const alerts: LeaseExpiryAlert[] = [];

  for (const unit of asset.units || []) {
    for (const contract of unit.contracts || []) {
      if (!contract.endDate) {
        continue;
      }
      const end = new Date(contract.endDate);
      if (end < now) {
        continue;
      }

      const severity = getLeaseSeverity(end, in30Days, in60Days, in90Days);
      if (!severity) {
        continue;
      }

      alerts.push({
        type: 'LEASE_EXPIRY',
        severity,
        assetId: asset.id,
        unitId: unit.id,
        contractId: contract.id,
        address,
        unitName: unit.description,
        tenantName: contract.tenantName,
        expiryDate: end.toISOString(),
        daysRemaining: daysBetween(now, end),
      });
    }
  }

  return alerts;
}

function createPaymentDelayAlert(asset: AlertAsset, now: Date): PaymentDelayAlert | null {
  const last45Days = new Date(now.getTime() - 45 * MS_PER_DAY);
  const recentIncome = (asset.transactions || []).some(
    (transaction) => transaction.type === 'INCOME' && new Date(transaction.date) >= last45Days,
  );
  if (recentIncome || !(asset.transactions || []).length) {
    return null;
  }

  return {
    type: 'POSSIBLE_PAYMENT_DELAY',
    severity: 'medium',
    assetId: asset.id,
    address: asset.address || asset.name,
    message: 'No rental income recorded in the last 45 days – check payments for this asset.',
  };
}

export async function getAlertsForUser(userId: string): Promise<PortfolioAlert[]> {
  const now = new Date();
  const assets = await prisma.asset.findMany({
    where: { userId },
    include: {
      units: { include: { contracts: true } },
      transactions: true,
    },
  });

  const alerts: PortfolioAlert[] = [];

  for (const asset of assets) {
    alerts.push(...createLeaseAlerts(asset, now));
    const paymentDelayAlert = createPaymentDelayAlert(asset, now);
    if (paymentDelayAlert) {
      alerts.push(paymentDelayAlert);
    }
  }

  const order: Record<AlertSeverity, number> = { high: 0, medium: 1, low: 2 };
  alerts.sort((a, b) => (order[a.severity] ?? 2) - (order[b.severity] ?? 2));

  return alerts;
}
