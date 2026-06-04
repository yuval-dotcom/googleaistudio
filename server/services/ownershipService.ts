import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';

export interface OwnershipInput {
  entityName?: string | null;
  percentage?: number | string | null;
}

function parsePercentage(value: number | string | null | undefined) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error('percentage must be a valid number');
  }
  return parsed;
}

export async function getOwnershipsByAssetId(assetId: string) {
  return prisma.ownership.findMany({
    where: { assetId },
    orderBy: { id: 'asc' },
  });
}

export async function getOwnershipById(ownershipId: string, assetId: string) {
  return prisma.ownership.findFirst({
    where: { id: ownershipId, assetId },
  });
}

export async function createOwnership(assetId: string, data: OwnershipInput) {
  if (!data.entityName || data.percentage == null) {
    throw new Error('entityName and percentage are required');
  }

  return prisma.ownership.create({
    data: {
      assetId,
      entityName: data.entityName,
      percentage: parsePercentage(data.percentage),
    },
  });
}

export async function updateOwnership(
  ownershipId: string,
  assetId: string,
  data: OwnershipInput,
) {
  await prisma.ownership.findFirstOrThrow({ where: { id: ownershipId, assetId } });

  const updateData: Prisma.OwnershipUpdateInput = {
    ...(data.entityName != null && { entityName: data.entityName }),
    ...(data.percentage != null && { percentage: parsePercentage(data.percentage) }),
  };

  return prisma.ownership.update({
    where: { id: ownershipId },
    data: updateData,
  });
}

export async function deleteOwnership(ownershipId: string, assetId: string) {
  await prisma.ownership.findFirstOrThrow({ where: { id: ownershipId, assetId } });
  return prisma.ownership.delete({
    where: { id: ownershipId },
  });
}
