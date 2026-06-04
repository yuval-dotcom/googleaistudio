import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

export interface ContractInput {
  tenantName?: string | null;
  monthlyRent?: number | string | null;
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  fileUrl?: string | null;
}

function parseMonthlyRent(value: ContractInput['monthlyRent']) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error('monthlyRent must be a valid number');
  }
  return parsed;
}

function parseCreateDate(value: ContractInput['startDate'], fieldName: string) {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`${fieldName} must be a valid date`);
  }
  return parsed;
}

function parseUpdateDate(value: ContractInput['startDate'], fieldName: string) {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || value === '') {
    return null;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`${fieldName} must be a valid date`);
  }
  return parsed;
}

export async function getContractsByUnitId(unitId: string) {
  return prisma.contract.findMany({
    where: { unitId },
    orderBy: { endDate: 'desc' },
  });
}

export async function getContractById(contractId: string, unitId: string) {
  return prisma.contract.findFirst({
    where: { id: contractId, unitId },
  });
}

export async function createContract(unitId: string, data: ContractInput) {
  if (data.monthlyRent == null) {
    throw new Error('monthlyRent is required');
  }

  return prisma.contract.create({
    data: {
      unitId,
      tenantName: data.tenantName ?? undefined,
      monthlyRent: parseMonthlyRent(data.monthlyRent),
      startDate: parseCreateDate(data.startDate, 'startDate'),
      endDate: parseCreateDate(data.endDate, 'endDate'),
      fileUrl: data.fileUrl ?? undefined,
    },
  });
}

export async function updateContract(
  contractId: string,
  unitId: string,
  data: ContractInput,
) {
  await prisma.contract.findFirstOrThrow({ where: { id: contractId, unitId } });
  const startDate = parseUpdateDate(data.startDate, 'startDate');
  const endDate = parseUpdateDate(data.endDate, 'endDate');

  const updateData: Prisma.ContractUpdateInput = {
    ...(data.tenantName !== undefined && { tenantName: data.tenantName }),
    ...(data.monthlyRent !== undefined && { monthlyRent: parseMonthlyRent(data.monthlyRent) }),
    ...(startDate !== undefined && { startDate }),
    ...(endDate !== undefined && { endDate }),
    ...(data.fileUrl !== undefined && { fileUrl: data.fileUrl }),
  };

  return prisma.contract.update({
    where: { id: contractId },
    data: updateData,
  });
}

export async function deleteContract(contractId: string, unitId: string) {
  await prisma.contract.findFirstOrThrow({ where: { id: contractId, unitId } });
  return prisma.contract.delete({
    where: { id: contractId },
  });
}
