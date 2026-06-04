import { AssetType, type PotentialDeal } from '@prisma/client';
import { prisma } from '../db/prisma.js';

export interface DealInput {
  name?: string | null;
  location?: string | null;
  assetType?: AssetType | string | null;
  purchasePrice?: number | string | null;
  equityAmount?: number | string | null;
  loanAmount?: number | string | null;
  interestRate?: number | string | null;
  holdYears?: number | string | null;
  expectedRent?: number | string | null;
  expectedOccupancy?: number | string | null;
  operatingExpenses?: number | string | null;
}

export interface DealMetrics {
  noi: number;
  capRate: number;
  cashOnCash: number;
}

export interface DealWithMetrics {
  deal: PotentialDeal;
  metrics: DealMetrics;
}

function normalizeAssetType(type: DealInput['assetType']): AssetType {
  if (!type) {
    return AssetType.COMMERCIAL;
  }
  const normalized = String(type).toLowerCase();
  if (normalized === 'residential') {
    return AssetType.RESIDENTIAL;
  }
  if (normalized === 'commercial') {
    return AssetType.COMMERCIAL;
  }
  if (normalized === 'shop' || normalized === 'logistics') {
    return AssetType.COMMERCIAL;
  }
  if (normalized === 'land') {
    return AssetType.LAND;
  }
  if (normalized === 'foreign') {
    return AssetType.FOREIGN;
  }
  if (normalized === 'pension' || normalized === 'pension_fund') {
    return AssetType.PENSION_FUND;
  }
  return AssetType.COMMERCIAL;
}

function toNumber(value: number | string | null | undefined, fallback = 0) {
  if (value == null) {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toNullableNumber(value: number | string | null | undefined) {
  if (value == null) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseRequiredNumber(value: number | string | null | undefined, fieldName: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${fieldName} must be a valid number`);
  }
  return parsed;
}

export function computeMetrics(deal: Pick<
  PotentialDeal,
  'purchasePrice' | 'equityAmount' | 'expectedRent' | 'expectedOccupancy' | 'operatingExpenses'
>): DealMetrics {
  const purchasePrice = deal.purchasePrice || 0;
  const equity = deal.equityAmount || 0;
  const expectedRent = deal.expectedRent || 0;
  const occupancy = deal.expectedOccupancy != null ? deal.expectedOccupancy : 1;
  const operatingExpenses = deal.operatingExpenses || 0;

  const annualIncome = expectedRent * occupancy;
  const noi = annualIncome - operatingExpenses;
  const capRate = purchasePrice ? (noi / purchasePrice) * 100 : 0;
  const cashOnCash = equity ? (noi / equity) * 100 : 0;

  return {
    noi,
    capRate,
    cashOnCash,
  };
}

export async function listDeals(): Promise<DealWithMetrics[]> {
  const deals = await prisma.potentialDeal.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return deals.map((deal) => ({
    deal,
    metrics: computeMetrics(deal),
  }));
}

export async function getDealById(id: string): Promise<DealWithMetrics | null> {
  const deal = await prisma.potentialDeal.findUnique({ where: { id } });
  if (!deal) {
    return null;
  }
  return {
    deal,
    metrics: computeMetrics(deal),
  };
}

export async function createDeal(data: DealInput): Promise<DealWithMetrics> {
  if (!data.name || !data.assetType || data.purchasePrice == null || data.equityAmount == null) {
    throw new Error('name, assetType, purchasePrice and equityAmount are required');
  }
  const purchasePrice = parseRequiredNumber(data.purchasePrice, 'purchasePrice');
  const equityAmount = parseRequiredNumber(data.equityAmount, 'equityAmount');

  const deal = await prisma.potentialDeal.create({
    data: {
      name: data.name,
      location: data.location ?? null,
      assetType: normalizeAssetType(data.assetType),
      purchasePrice,
      equityAmount,
      loanAmount: toNumber(data.loanAmount),
      interestRate: toNullableNumber(data.interestRate),
      holdYears: toNullableNumber(data.holdYears),
      expectedRent: toNumber(data.expectedRent),
      expectedOccupancy: toNumber(data.expectedOccupancy, 1),
      operatingExpenses: toNumber(data.operatingExpenses),
    },
  });
  return {
    deal,
    metrics: computeMetrics(deal),
  };
}
