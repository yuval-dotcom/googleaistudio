import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

export interface LoanInput {
  originalAmount?: number | string | null;
  currentBalance?: number | string | null;
  monthlyPayment?: number | string | null;
  principalPayment?: number | string | null;
  interestPayment?: number | string | null;
}

function toNumber(value: number | string | null | undefined, fieldName: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${fieldName} must be a valid number`);
  }
  return parsed;
}

function assertLoanInput(data: LoanInput) {
  const required = [
    'originalAmount',
    'currentBalance',
    'monthlyPayment',
    'principalPayment',
    'interestPayment',
  ] as const;

  for (const key of required) {
    if (data[key] == null) {
      throw new Error(`${key} is required`);
    }
  }
}

export async function getLoansByAssetId(assetId: string) {
  return prisma.loan.findMany({
    where: { assetId },
    orderBy: { id: 'asc' },
  });
}

export async function getLoanById(loanId: string, assetId: string) {
  return prisma.loan.findFirst({
    where: { id: loanId, assetId },
  });
}

export async function createLoan(assetId: string, data: LoanInput) {
  assertLoanInput(data);

  return prisma.loan.create({
    data: {
      assetId,
      originalAmount: toNumber(data.originalAmount, 'originalAmount'),
      currentBalance: toNumber(data.currentBalance, 'currentBalance'),
      monthlyPayment: toNumber(data.monthlyPayment, 'monthlyPayment'),
      principalPayment: toNumber(data.principalPayment, 'principalPayment'),
      interestPayment: toNumber(data.interestPayment, 'interestPayment'),
    },
  });
}

export async function updateLoan(loanId: string, assetId: string, data: LoanInput) {
  await prisma.loan.findFirstOrThrow({ where: { id: loanId, assetId } });

  const updateData: Prisma.LoanUpdateInput = {
    ...(data.originalAmount != null && { originalAmount: toNumber(data.originalAmount, 'originalAmount') }),
    ...(data.currentBalance != null && { currentBalance: toNumber(data.currentBalance, 'currentBalance') }),
    ...(data.monthlyPayment != null && { monthlyPayment: toNumber(data.monthlyPayment, 'monthlyPayment') }),
    ...(data.principalPayment != null && {
      principalPayment: toNumber(data.principalPayment, 'principalPayment'),
    }),
    ...(data.interestPayment != null && { interestPayment: toNumber(data.interestPayment, 'interestPayment') }),
  };

  return prisma.loan.update({
    where: { id: loanId },
    data: updateData,
  });
}

export async function deleteLoan(loanId: string, assetId: string) {
  await prisma.loan.findFirstOrThrow({ where: { id: loanId, assetId } });
  return prisma.loan.delete({
    where: { id: loanId },
  });
}
