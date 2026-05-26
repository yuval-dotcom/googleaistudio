import { describe, expect, it } from 'vitest';
import { splitTransactionByOwnership, type DomainTransaction } from '../../../../models/domain/transactionModel';
import type { ResolvedPartnerOwnership } from '../../../../models/domain/ownershipModel';

describe('transactionModel', () => {
  const ownership: ResolvedPartnerOwnership[] = [
    { partnerId: 'yuval', percentage: 60, sourceOwnerIds: ['yuval'] },
    { partnerId: 'partner-1', percentage: 40, sourceOwnerIds: ['partner-1'] },
  ];

  it('splits income according to ownership percentages', () => {
    const transaction: DomainTransaction = {
      id: 'tx-income',
      assetId: 'asset-1',
      date: '2026-01-01',
      amount: 1000,
      currency: 'NIS',
      kind: 'income',
    };

    expect(splitTransactionByOwnership(transaction, ownership)).toEqual([
      { partnerId: 'yuval', percentage: 60, amount: 600, paidAmount: 0, reimbursementAmount: 0 },
      { partnerId: 'partner-1', percentage: 40, amount: 400, paidAmount: 0, reimbursementAmount: 0 },
    ]);
  });

  it('calculates reimbursements when one partner pays a shared expense', () => {
    const transaction: DomainTransaction = {
      id: 'tx-expense',
      assetId: 'asset-1',
      date: '2026-01-01',
      amount: 1000,
      currency: 'NIS',
      kind: 'operating_expense',
      paidByPartnerId: 'yuval',
    };

    expect(splitTransactionByOwnership(transaction, ownership)).toEqual([
      { partnerId: 'yuval', percentage: 60, amount: -600, paidAmount: 1000, reimbursementAmount: 400 },
      { partnerId: 'partner-1', percentage: 40, amount: -400, paidAmount: 0, reimbursementAmount: -400 },
    ]);
  });
});
