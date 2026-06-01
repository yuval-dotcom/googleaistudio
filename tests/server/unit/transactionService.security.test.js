import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../server/db/prisma.js', () => ({
  prisma: {
    asset: {
      findFirst: vi.fn(),
    },
    transaction: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

import { prisma } from '../../../server/db/prisma.js';
import * as transactionService from '../../../server/services/transactionService.js';

describe('transactionService security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks moving a transaction to an asset owned by another user', async () => {
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'tx-1',
      assetId: 'asset-owned',
      asset: { id: 'asset-owned', userId: 'user-1' },
    });
    prisma.asset.findFirst.mockResolvedValue(null);

    await expect(
      transactionService.updateTransaction('tx-1', { assetId: 'asset-other' }, 'user-1')
    ).rejects.toThrow('Asset not found');

    expect(prisma.asset.findFirst).toHaveBeenCalledWith({
      where: { id: 'asset-other', userId: 'user-1' },
    });
    expect(prisma.transaction.update).not.toHaveBeenCalled();
  });

  it('allows moving a transaction only to another asset owned by the same user', async () => {
    prisma.transaction.findUnique.mockResolvedValue({
      id: 'tx-1',
      assetId: 'asset-owned',
      asset: { id: 'asset-owned', userId: 'user-1' },
    });
    prisma.asset.findFirst.mockResolvedValue({ id: 'asset-2', userId: 'user-1' });
    prisma.transaction.update.mockResolvedValue({
      id: 'tx-1',
      assetId: 'asset-2',
    });

    const updated = await transactionService.updateTransaction(
      'tx-1',
      { assetId: 'asset-2', amount: 500 },
      'user-1'
    );

    expect(updated.assetId).toBe('asset-2');
    expect(prisma.transaction.update).toHaveBeenCalledWith({
      where: { id: 'tx-1' },
      data: expect.objectContaining({ assetId: 'asset-2', amount: 500 }),
      include: { asset: true },
    });
  });
});
