import { AssetType, type PotentialDeal, type Prisma, type UserRole } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import {
  computeAdvancedDealMetrics,
  type DealAnalysisInput,
  type NumericDealMetrics,
} from './dealAnalysisModel.js';
import { claimAiUsage, toQuotaResponse, type AiQuotaResult } from './aiUsageService.js';
import {
  researchMarketForDeal,
  type DealPrivacyMode,
  type MarketResearchResult,
} from './marketResearchService.js';

export interface DealInput {
  name?: string | null;
  location?: string | null;
  country?: string | null;
  city?: string | null;
  address?: string | null;
  currency?: string | null;
  assetType?: AssetType | string | null;
  purchasePrice?: number | string | null;
  equityAmount?: number | string | null;
  loanAmount?: number | string | null;
  interestRate?: number | string | null;
  holdYears?: number | string | null;
  amortizationYears?: number | string | null;
  annualDebtService?: number | string | null;
  expectedRent?: number | string | null;
  expectedOccupancy?: number | string | null;
  operatingExpenses?: number | string | null;
  acquisitionCosts?: number | string | null;
  saleCosts?: number | string | null;
  capexReserve?: number | string | null;
  rentGrowthRate?: number | string | null;
  expenseGrowthRate?: number | string | null;
  exitCapRate?: number | string | null;
  terminalValue?: number | string | null;
  incomeTaxRate?: number | string | null;
  purchaseExchangeRate?: number | string | null;
  currentExchangeRate?: number | string | null;
}

export interface DealMetrics {
  noi: number;
  capRate: number;
  cashOnCash: number;
  cashOnCashAfterDebt: number;
  ltv: number;
  dscr: number | null;
  irr: number | null;
  score: number;
  decision: string;
}

export interface DealWithMetrics {
  deal: PotentialDeal;
  metrics: DealMetrics;
}

export interface DealAccess {
  userId: string;
  role?: UserRole | null;
}

export interface DealReportInput {
  privacyMode?: DealPrivacyMode | string | null;
  includeMarketResearch?: boolean | null;
}

export interface PortfolioComparison {
  matchingAssets: number;
  averageCapRate: number | null;
  averageCashOnCash: number | null;
  averageLtv: number | null;
  capRateDelta: number | null;
  cashOnCashDelta: number | null;
  notes: string[];
}

export interface DealReport {
  id: string;
  dealId: string;
  privacyMode: DealPrivacyMode;
  includeMarketResearch: boolean;
  numericMetrics: NumericDealMetrics;
  portfolioComparison: PortfolioComparison;
  marketResearch: MarketResearchResult;
  sources: MarketResearchResult['sources'];
  usageQuota: ReturnType<typeof toQuotaResponse>;
  createdAt: Date;
}

export class DealQuotaExceededError extends Error {
  quota: AiQuotaResult;

  constructor(quota: AiQuotaResult) {
    super('AI_REPORT_LIMIT_REACHED');
    this.quota = quota;
  }
}

type PortfolioAsset = Prisma.AssetGetPayload<{
  include: {
    transactions: true;
    loans: true;
    units: { include: { contracts: true } };
  };
}>;

function isAdmin(access: DealAccess): boolean {
  return access.role === 'ADMIN';
}

function normalizeAssetType(type: DealInput['assetType']): AssetType {
  if (!type) return AssetType.COMMERCIAL;
  const normalized = String(type).toLowerCase();
  if (normalized === 'residential') return AssetType.RESIDENTIAL;
  if (normalized === 'commercial') return AssetType.COMMERCIAL;
  if (normalized === 'shop' || normalized === 'logistics') return AssetType.COMMERCIAL;
  if (normalized === 'land') return AssetType.LAND;
  if (normalized === 'foreign') return AssetType.FOREIGN;
  if (normalized === 'pension' || normalized === 'pension_fund') return AssetType.PENSION_FUND;
  return AssetType.COMMERCIAL;
}

function normalizeCountry(country: unknown): string {
  const value = String(country || '').trim().toUpperCase();
  if (['IL', 'ISRAEL', 'ישראל'].includes(value)) return 'IL';
  if (['US', 'USA', 'UNITED STATES', 'ארצות הברית'].includes(value)) return 'US';
  if (['DE', 'GERMANY', 'גרמניה'].includes(value)) return 'DE';
  return 'IL';
}

function normalizeCurrency(currency: unknown): string {
  const value = String(currency || '').trim().toUpperCase();
  return ['NIS', 'USD', 'EUR'].includes(value) ? value : 'NIS';
}

function toNumber(value: number | string | null | undefined, fallback = 0) {
  if (value == null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toNullableNumber(value: number | string | null | undefined) {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseRequiredNumber(value: number | string | null | undefined, fieldName: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${fieldName} must be a valid positive number`);
  }
  return parsed;
}

function toDealMetrics(metrics: NumericDealMetrics): DealMetrics {
  return {
    noi: metrics.noi,
    capRate: metrics.capRate,
    cashOnCash: metrics.cashOnCash,
    cashOnCashAfterDebt: metrics.cashOnCashAfterDebt,
    ltv: metrics.ltv,
    dscr: metrics.dscr,
    irr: metrics.irr,
    score: metrics.score,
    decision: metrics.decision,
  };
}

function toAnalysisInput(deal: PotentialDeal): DealAnalysisInput {
  return {
    country: deal.country,
    currency: deal.currency,
    purchasePrice: deal.purchasePrice,
    equityAmount: deal.equityAmount,
    loanAmount: deal.loanAmount,
    interestRate: deal.interestRate,
    holdYears: deal.holdYears,
    amortizationYears: deal.amortizationYears,
    annualDebtService: deal.annualDebtService,
    expectedRent: deal.expectedRent,
    expectedOccupancy: deal.expectedOccupancy,
    operatingExpenses: deal.operatingExpenses,
    acquisitionCosts: deal.acquisitionCosts,
    saleCosts: deal.saleCosts,
    capexReserve: deal.capexReserve,
    rentGrowthRate: deal.rentGrowthRate,
    expenseGrowthRate: deal.expenseGrowthRate,
    exitCapRate: deal.exitCapRate,
    terminalValue: deal.terminalValue,
    incomeTaxRate: deal.incomeTaxRate,
    purchaseExchangeRate: deal.purchaseExchangeRate,
    currentExchangeRate: deal.currentExchangeRate,
  };
}

function scopeWhere(access: DealAccess): Prisma.PotentialDealWhereInput {
  return isAdmin(access) ? {} : { userId: access.userId };
}

function hasActiveContract(contract: { endDate: Date | null }, now = new Date()) {
  return !contract.endDate || new Date(contract.endDate).getTime() >= now.getTime();
}

function activeContractAnnualRent(asset: PortfolioAsset): number {
  return asset.units.reduce(
    (sum, unit) =>
      sum +
      unit.contracts
        .filter((contract) => hasActiveContract(contract))
        .reduce((contractSum, contract) => contractSum + (contract.monthlyRent || 0) * 12, 0),
    0,
  );
}

function portfolioAssetMetrics(asset: PortfolioAsset) {
  const value = asset.currentValue > 0 ? asset.currentValue : asset.purchasePrice;
  const incomeTx = asset.transactions.filter((transaction) => transaction.type === 'INCOME');
  const expenseTx = asset.transactions.filter((transaction) => transaction.type === 'EXPENSE');
  const annualIncome = incomeTx.length
    ? incomeTx.reduce((sum, transaction) => sum + transaction.amount, 0)
    : activeContractAnnualRent(asset);
  const expenses = expenseTx.reduce((sum, transaction) => sum + transaction.amount, 0);
  const loanBalance = asset.loans.reduce((sum, loan) => sum + (loan.currentBalance || 0), 0);
  const debtService = asset.loans.reduce((sum, loan) => sum + (loan.monthlyPayment || 0) * 12, 0);
  const noi = annualIncome - expenses;
  const equity = Math.max(value - loanBalance, 1);
  return {
    capRate: value > 0 ? (noi / value) * 100 : 0,
    cashOnCash: ((noi - debtService) / equity) * 100,
    ltv: value > 0 ? (loanBalance / value) * 100 : 0,
  };
}

function avg(values: number[]): number | null {
  const finite = values.filter(Number.isFinite);
  if (finite.length === 0) return null;
  return Math.round((finite.reduce((sum, value) => sum + value, 0) / finite.length) * 100) / 100;
}

async function buildPortfolioComparison(
  deal: PotentialDeal,
  metrics: NumericDealMetrics,
  access: DealAccess,
): Promise<PortfolioComparison> {
  const assets = await prisma.asset.findMany({
    where: {
      ...(isAdmin(access) ? {} : { userId: access.userId }),
      ...(deal.country ? { country: deal.country } : {}),
    } as Prisma.AssetWhereInput,
    include: { transactions: true, loans: true, units: { include: { contracts: true } } },
  });
  const matching = assets.filter((asset) => asset.type === deal.assetType);
  const rows = matching.map(portfolioAssetMetrics);
  const averageCapRate = avg(rows.map((row) => row.capRate));
  const averageCashOnCash = avg(rows.map((row) => row.cashOnCash));
  const averageLtv = avg(rows.map((row) => row.ltv));
  const capRateDelta = averageCapRate == null ? null : Math.round((metrics.capRate - averageCapRate) * 100) / 100;
  const cashOnCashDelta =
    averageCashOnCash == null ? null : Math.round((metrics.cashOnCashAfterDebt - averageCashOnCash) * 100) / 100;
  const notes = [
    matching.length === 0
      ? 'No matching portfolio assets were found for this country and asset type.'
      : `Compared against ${matching.length} matching portfolio asset${matching.length === 1 ? '' : 's'}.`,
    capRateDelta != null && capRateDelta < 0 ? 'Deal cap rate is below the matching portfolio average.' : '',
    cashOnCashDelta != null && cashOnCashDelta < 0 ? 'Deal cash-on-cash is below the matching portfolio average.' : '',
  ].filter(Boolean);

  return {
    matchingAssets: matching.length,
    averageCapRate,
    averageCashOnCash,
    averageLtv,
    capRateDelta,
    cashOnCashDelta,
    notes,
  };
}

function normalizePrivacyMode(value: unknown): DealPrivacyMode {
  return value === 'full_address' ? 'full_address' : 'anonymous';
}

function emptyMarketResearch(privacyMode: DealPrivacyMode): MarketResearchResult {
  return {
    status: 'skipped',
    text: '',
    sources: [],
    queries: [],
    privacyMode,
    checkedAt: new Date().toISOString(),
  };
}

export function computeMetrics(deal: PotentialDeal): DealMetrics {
  return toDealMetrics(computeAdvancedDealMetrics(toAnalysisInput(deal)));
}

export async function listDeals(access: DealAccess): Promise<DealWithMetrics[]> {
  const deals = await prisma.potentialDeal.findMany({
    where: scopeWhere(access),
    orderBy: { createdAt: 'desc' },
  });
  return deals.map((deal) => ({
    deal,
    metrics: computeMetrics(deal),
  }));
}

export async function getDealById(id: string, access: DealAccess): Promise<DealWithMetrics | null> {
  const deal = await prisma.potentialDeal.findFirst({ where: { id, ...scopeWhere(access) } });
  if (!deal) return null;
  return {
    deal,
    metrics: computeMetrics(deal),
  };
}

export async function createDeal(data: DealInput, userId: string): Promise<DealWithMetrics> {
  if (!data.name || !data.assetType || data.purchasePrice == null || data.equityAmount == null) {
    throw new Error('name, assetType, purchasePrice and equityAmount are required');
  }
  const purchasePrice = parseRequiredNumber(data.purchasePrice, 'purchasePrice');
  const equityAmount = parseRequiredNumber(data.equityAmount, 'equityAmount');

  const deal = await prisma.potentialDeal.create({
    data: {
      userId,
      name: String(data.name).trim(),
      location: data.location?.trim() || null,
      country: normalizeCountry(data.country),
      city: data.city?.trim() || null,
      address: data.address?.trim() || null,
      currency: normalizeCurrency(data.currency),
      assetType: normalizeAssetType(data.assetType),
      purchasePrice,
      equityAmount,
      loanAmount: toNumber(data.loanAmount),
      interestRate: toNullableNumber(data.interestRate),
      holdYears: toNullableNumber(data.holdYears),
      amortizationYears: toNullableNumber(data.amortizationYears),
      annualDebtService: toNullableNumber(data.annualDebtService),
      expectedRent: toNumber(data.expectedRent),
      expectedOccupancy: toNumber(data.expectedOccupancy, 1),
      operatingExpenses: toNumber(data.operatingExpenses),
      acquisitionCosts: toNumber(data.acquisitionCosts),
      saleCosts: toNumber(data.saleCosts),
      capexReserve: toNumber(data.capexReserve),
      rentGrowthRate: toNullableNumber(data.rentGrowthRate),
      expenseGrowthRate: toNullableNumber(data.expenseGrowthRate),
      exitCapRate: toNullableNumber(data.exitCapRate),
      terminalValue: toNullableNumber(data.terminalValue),
      incomeTaxRate: toNullableNumber(data.incomeTaxRate),
      purchaseExchangeRate: toNullableNumber(data.purchaseExchangeRate),
      currentExchangeRate: toNullableNumber(data.currentExchangeRate),
    },
  });
  return {
    deal,
    metrics: computeMetrics(deal),
  };
}

export async function createDealReport(
  dealId: string,
  data: DealReportInput,
  access: DealAccess,
): Promise<DealReport | null> {
  const deal = await prisma.potentialDeal.findFirst({ where: { id: dealId, ...scopeWhere(access) } });
  if (!deal) return null;

  const quota = await claimAiUsage(access.userId, 'report');
  if (!quota.allowed) throw new DealQuotaExceededError(quota);

  const privacyMode = normalizePrivacyMode(data.privacyMode);
  const includeMarketResearch = Boolean(data.includeMarketResearch);
  const numericMetrics = computeAdvancedDealMetrics(toAnalysisInput(deal));
  const portfolioComparison = await buildPortfolioComparison(deal, numericMetrics, access);
  const marketResearch = includeMarketResearch
    ? await researchMarketForDeal({
        apiKey: process.env.GEMINI_API_KEY,
        deal,
        metrics: numericMetrics,
        privacyMode,
      })
    : emptyMarketResearch(privacyMode);

  const saved = await prisma.dealReport.create({
    data: {
      dealId: deal.id,
      userId: access.userId,
      privacyMode,
      includeMarketResearch,
      numericMetrics: numericMetrics as unknown as Prisma.InputJsonValue,
      portfolioComparison: portfolioComparison as unknown as Prisma.InputJsonValue,
      marketResearch: marketResearch as unknown as Prisma.InputJsonValue,
      sources: marketResearch.sources as unknown as Prisma.InputJsonValue,
      usageQuota: toQuotaResponse(quota) as unknown as Prisma.InputJsonValue,
    },
  });

  return {
    id: saved.id,
    dealId: saved.dealId,
    privacyMode,
    includeMarketResearch,
    numericMetrics,
    portfolioComparison,
    marketResearch,
    sources: marketResearch.sources,
    usageQuota: toQuotaResponse(quota),
    createdAt: saved.createdAt,
  };
}
