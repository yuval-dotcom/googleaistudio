import type { Prisma, TransactionType } from '@prisma/client';
import { prisma } from '../db/prisma.js';

export interface TransactionInput {
  assetId?: string | null;
  type?: TransactionType | string | null;
  amount?: number | string | null;
  date?: Date | string | null;
  description?: string | null;
}

function normalizeTransactionType(type: TransactionInput['type']): TransactionType {
  return String(type).toUpperCase() as TransactionType;
}

function parseAmount(value: number | string | null | undefined) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error('amount must be a valid number');
  }
  return parsed;
}

function toTransactionData(data: TransactionInput): Prisma.TransactionUncheckedCreateInput {
  const { assetId, type, amount, date, description } = data;
  if (!assetId || !type || amount == null) {
    throw new Error('assetId, type and amount are required');
  }

  return {
    assetId,
    type: normalizeTransactionType(type),
    amount: parseAmount(amount),
    date: date ? new Date(date) : undefined,
    description: description ?? undefined,
  };
}

export async function getTransactions(assetId: string | null = null, userId: string | null = null) {
  const where: Prisma.TransactionWhereInput = {};
  if (assetId) {
    where.assetId = assetId;
  }
  if (userId != null) {
    where.asset = { userId };
  }

  return prisma.transaction.findMany({
    where,
    include: { asset: true },
    orderBy: { date: 'desc' },
  });
}

export async function getTransactionById(id: string, userId: string | null = null) {
  const tx = await prisma.transaction.findUnique({
    where: { id },
    include: { asset: true },
  });
  if (!tx) {
    return null;
  }
  if (userId != null && tx.asset?.userId !== userId) {
    return null;
  }
  return tx;
}

export async function createTransaction(data: TransactionInput, userId: string | null = null) {
  const transactionData = toTransactionData(data);

  if (userId != null) {
    const asset = await prisma.asset.findFirst({
      where: { id: transactionData.assetId, userId },
    });
    if (!asset) {
      throw new Error('Asset not found');
    }
  }

  return prisma.transaction.create({
    data: transactionData,
    include: { asset: true },
  });
}

export async function updateTransaction(
  id: string,
  data: TransactionInput,
  userId: string | null = null,
) {
  if (userId != null) {
    const existing = await getTransactionById(id, userId);
    if (!existing) {
      return null;
    }
    if (data.assetId != null) {
      const targetAsset = await prisma.asset.findFirst({
        where: { id: data.assetId, userId },
      });
      if (!targetAsset) {
        throw new Error('Asset not found');
      }
    }
  }
  if ('amount' in data && data.amount == null) {
    throw new Error('Amount cannot be null');
  }

  return prisma.transaction.update({
    where: { id },
    data: {
      ...(data.assetId != null && { assetId: data.assetId }),
      ...(data.type != null && { type: normalizeTransactionType(data.type) }),
      ...(data.amount != null && { amount: parseAmount(data.amount) }),
      ...(data.date !== undefined && { date: data.date ? new Date(data.date) : undefined }),
      ...(data.description !== undefined && { description: data.description }),
    },
    include: { asset: true },
  });
}

export async function deleteTransaction(id: string, userId: string | null = null) {
  if (userId != null) {
    const existing = await getTransactionById(id, userId);
    if (!existing) {
      return null;
    }
  }

  return prisma.transaction.delete({
    where: { id },
  });
}
