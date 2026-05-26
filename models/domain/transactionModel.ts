import type { DomainCurrencyCode } from './assetModel';
import type { ResolvedPartnerOwnership } from './ownershipModel';

export type TransactionKind =
  | 'income'
  | 'operating_expense'
  | 'one_time_expense'
  | 'tax'
  | 'financing'
  | 'construction_capex';

export interface ManualTransactionSplit {
  partnerId: string;
  percentage: number;
}

export interface DomainTransaction {
  id: string;
  assetId: string;
  unitId?: string;
  date: string;
  amount: number;
  currency: DomainCurrencyCode;
  kind: TransactionKind;
  description?: string;
  paidByPartnerId?: string;
  splitStrategy?: 'ownership' | 'manual';
  manualSplits?: ManualTransactionSplit[];
}

export interface PartnerTransactionShare {
  partnerId: string;
  percentage: number;
  amount: number;
  paidAmount: number;
  reimbursementAmount: number;
}

const EXPENSE_KINDS: TransactionKind[] = [
  'operating_expense',
  'one_time_expense',
  'tax',
  'financing',
  'construction_capex',
];

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isExpenseKind(kind: TransactionKind): boolean {
  return EXPENSE_KINDS.includes(kind);
}

function getSplitPercentages(
  transaction: DomainTransaction,
  ownershipShares: ResolvedPartnerOwnership[],
): Array<{ partnerId: string; percentage: number }> {
  if (transaction.splitStrategy === 'manual' && transaction.manualSplits?.length) {
    return transaction.manualSplits.map((split) => ({
      partnerId: split.partnerId,
      percentage: split.percentage,
    }));
  }

  return ownershipShares.map((share) => ({
    partnerId: share.partnerId,
    percentage: share.percentage,
  }));
}

export function splitTransactionByOwnership(
  transaction: DomainTransaction,
  ownershipShares: ResolvedPartnerOwnership[],
): PartnerTransactionShare[] {
  const percentages = getSplitPercentages(transaction, ownershipShares);
  const isExpense = isExpenseKind(transaction.kind);

  return percentages.map((split) => {
    const shareAmount = roundMoney((transaction.amount * split.percentage) / 100);
    const paidAmount = isExpense && transaction.paidByPartnerId === split.partnerId ? transaction.amount : 0;
    const reimbursementAmount = isExpense ? roundMoney(paidAmount - shareAmount) : 0;

    return {
      partnerId: split.partnerId,
      percentage: split.percentage,
      amount: isExpense ? -shareAmount : shareAmount,
      paidAmount,
      reimbursementAmount,
    };
  });
}
