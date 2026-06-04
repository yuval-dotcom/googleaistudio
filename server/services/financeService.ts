import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

type ProjectionAsset = Prisma.AssetGetPayload<{
  include: {
    transactions: true;
    loans: true;
    units: { include: { contracts: true } };
  };
}>;

type OwnershipIncomeAsset = Prisma.AssetGetPayload<{
  include: {
    ownerships: true;
    transactions: true;
    units: { include: { contracts: true } };
  };
}>;

export interface CashFlowProjectionItem {
  year: number;
  revenue: number;
  expenses: number;
  netCashFlow: number;
  balance: number;
}

export interface OwnershipIncomeItem {
  entityName: string;
  percentage: number;
  income: number;
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

function getAssetWhere(assetId: string, userId: string | null): Prisma.AssetWhereInput {
  return userId != null ? { id: assetId, userId } : { id: assetId };
}

function getMonthlyIncome(asset: ProjectionAsset) {
  const incomeTx = asset.transactions.filter((transaction) => transaction.type === 'INCOME');
  return incomeTx.length
    ? incomeTx.reduce((sum, transaction) => sum + transaction.amount, 0) / 12
    : 0;
}

function getMonthlyExpense(asset: ProjectionAsset) {
  const expenseTx = asset.transactions.filter((transaction) => transaction.type === 'EXPENSE');
  return expenseTx.length
    ? expenseTx.reduce((sum, transaction) => sum + transaction.amount, 0) / 12
    : 0;
}

function isActiveContract(contract: { endDate: Date | null }, currentDate = new Date()) {
  return !contract.endDate || new Date(contract.endDate) >= currentDate;
}

function getMonthlyContractRent(asset: ProjectionAsset, currentDate = new Date()) {
  return (
    asset.units?.reduce(
      (sum, unit) =>
        sum +
        (unit.contracts?.filter((contract) => isActiveContract(contract, currentDate)).reduce(
          (contractSum, contract) => contractSum + (contract.monthlyRent || 0),
          0,
        ) || 0),
      0,
    ) || 0
  );
}

/**
 * Get cash flow projection for an asset. If userId is supplied, the asset must belong to that user.
 */
export async function getProjection(
  assetId: string,
  userId: string | null,
  years = 5,
): Promise<CashFlowProjectionItem[] | null> {
  const asset = await prisma.asset.findFirst({
    where: getAssetWhere(assetId, userId),
    include: { transactions: true, loans: true, units: { include: { contracts: true } } },
  });
  if (!asset) {
    return null;
  }

  const currentYear = new Date().getFullYear();
  const currentDate = new Date();
  const monthlyIncome = getMonthlyIncome(asset);
  const monthlyExpense = getMonthlyExpense(asset);
  const contractRent = getMonthlyContractRent(asset, currentDate);
  const revenue = monthlyIncome || contractRent || 0;
  const loanPayment =
    asset.loans?.reduce((sum, loan) => sum + (loan.monthlyPayment || 0), 0) || 0;
  const expenses = monthlyExpense + loanPayment;

  const projection: CashFlowProjectionItem[] = [];
  for (let offset = 0; offset < years; offset += 1) {
    const yearRevenue = revenue * 12;
    const yearExpenses = expenses * 12;
    projection.push({
      year: currentYear + offset,
      revenue: roundMoney(yearRevenue),
      expenses: roundMoney(yearExpenses),
      netCashFlow: roundMoney(yearRevenue - yearExpenses),
      // This is the static current asset market value, not an accumulating cash balance.
      balance: asset.currentValue,
    });
  }

  return projection;
}

/**
 * Get income per ownership entity: total income multiplied by the ownership percentage.
 */
export async function getOwnershipIncome(
  assetId: string,
  userId: string | null,
): Promise<OwnershipIncomeItem[] | null> {
  const asset: OwnershipIncomeAsset | null = await prisma.asset.findFirst({
    where: getAssetWhere(assetId, userId),
    include: { ownerships: true, transactions: true, units: { include: { contracts: true } } },
  });
  if (!asset) {
    return null;
  }

  const incomeTx = asset.transactions.filter((transaction) => transaction.type === 'INCOME');
  const totalFromTx = incomeTx.reduce((sum, transaction) => sum + transaction.amount, 0);
  const currentDate = new Date();
  const totalFromContracts = (asset.units || []).reduce(
    (sum, unit) =>
      sum +
      (unit.contracts?.filter((contract) => isActiveContract(contract, currentDate)).reduce(
        (contractSum, contract) => contractSum + (contract.monthlyRent || 0) * 12,
        0,
      ) || 0),
    0,
  );
  const totalIncome = totalFromTx + totalFromContracts;

  return (asset.ownerships || []).map((ownership) => {
    const percentage = ownership.percentage > 1 ? ownership.percentage / 100 : ownership.percentage;
    return {
      entityName: ownership.entityName,
      percentage: ownership.percentage,
      income: roundMoney(totalIncome * percentage),
    };
  });
}
