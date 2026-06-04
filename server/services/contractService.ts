import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

export interface ContractInput {
  tenantName?: string | null;
  monthlyRent?: number | string | null;
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  fileUrl?: string | null;
}

function toNullableDate(value: ContractInput['startDate']) {
  return value ? new Date(value) : null;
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
      monthlyRent: Number(data.monthlyRent),
      startDate: data.startDate ? new Date(data.startDate) : undefined,
      endDate: data.endDate ? new Date(data.endDate) : undefined,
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

  const updateData: Prisma.ContractUpdateInput = {
    ...(data.tenantName !== undefined && { tenantName: data.tenantName }),
    ...(data.monthlyRent !== undefined && { monthlyRent: Number(data.monthlyRent) }),
    ...(data.startDate !== undefined && { startDate: toNullableDate(data.startDate) }),
    ...(data.endDate !== undefined && { endDate: toNullableDate(data.endDate) }),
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
