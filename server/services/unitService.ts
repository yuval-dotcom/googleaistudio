import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

export interface UnitInput {
  description?: string | null;
  sizeSqm?: number | string | null;
  status?: string | null;
}

function toOptionalNumber(value: UnitInput['sizeSqm']) {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error('sizeSqm must be a valid number');
  }
  return parsed;
}

export async function getUnitsByAssetId(assetId: string) {
  return prisma.unit.findMany({
    where: { assetId },
    include: { contracts: true },
    orderBy: { id: 'asc' },
  });
}

export async function getUnitById(unitId: string, assetId: string) {
  return prisma.unit.findFirst({
    where: { id: unitId, assetId },
    include: { contracts: true },
  });
}

export async function getUnitWithAsset(unitId: string) {
  return prisma.unit.findUnique({
    where: { id: unitId },
    include: { asset: true, contracts: true },
  });
}

export async function createUnit(assetId: string, data: UnitInput) {
  if (!data.description) {
    throw new Error('description is required');
  }

  return prisma.unit.create({
    data: {
      assetId,
      description: data.description,
      sizeSqm: toOptionalNumber(data.sizeSqm),
      status: data.status ?? 'Vacant',
    },
    include: { contracts: true },
  });
}

export async function updateUnit(unitId: string, assetId: string, data: UnitInput) {
  await prisma.unit.findFirstOrThrow({ where: { id: unitId, assetId } });

  const updateData: Prisma.UnitUpdateInput = {
    ...(data.description != null && { description: data.description }),
    ...(data.sizeSqm != null && data.sizeSqm !== '' && { sizeSqm: toOptionalNumber(data.sizeSqm) }),
    ...(data.status != null && { status: data.status }),
  };

  return prisma.unit.update({
    where: { id: unitId },
    data: updateData,
    include: { contracts: true },
  });
}

export async function deleteUnit(unitId: string, assetId: string) {
  await prisma.unit.findFirstOrThrow({ where: { id: unitId, assetId } });
  return prisma.unit.delete({
    where: { id: unitId },
  });
}
