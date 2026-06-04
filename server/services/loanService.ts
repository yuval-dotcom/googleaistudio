import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

export interface LoanInput {
  originalAmount?: number | string | null;
  currentBalance?: number | string | null;
  monthlyPayment?: number | string | null;
  principalPayment?: number | string | null;
  interestPayment?: number | string | null;
}

function toNumber(value: number | string | null | undefined) {
  return Number(value);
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
      originalAmount: toNumber(data.originalAmount),
      currentBalance: toNumber(data.currentBalance),
      monthlyPayment: toNumber(data.monthlyPayment),
      principalPayment: toNumber(data.principalPayment),
      interestPayment: toNumber(data.interestPayment),
    },
  });
}

export async function updateLoan(loanId: string, assetId: string, data: LoanInput) {
  await prisma.loan.findFirstOrThrow({ where: { id: loanId, assetId } });

  const updateData: Prisma.LoanUpdateInput = {
    ...(data.originalAmount !== undefined && { originalAmount: toNumber(data.originalAmount) }),
    ...(data.currentBalance !== undefined && { currentBalance: toNumber(data.currentBalance) }),
    ...(data.monthlyPayment !== undefined && { monthlyPayment: toNumber(data.monthlyPayment) }),
    ...(data.principalPayment !== undefined && {
      principalPayment: toNumber(data.principalPayment),
    }),
    ...(data.interestPayment !== undefined && { interestPayment: toNumber(data.interestPayment) }),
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
