import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../server/db/prisma.js', () => {
  return {
    prisma: {
      asset: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    },
  };
});

// Import after mocking prisma
import { prisma } from '../../../server/db/prisma.js';
import * as assetService from '../../../server/services/assetService.ts';

describe('assetService (server)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getAllAssets forwards userId filter and returns list', async () => {
    (prisma.asset.findMany as any).mockResolvedValue([
      {
        id: 'a1',
        userId: 'u1',
        name: 'Asset 1',
        type: 'RESIDENTIAL',
        country: 'Israel',
        city: 'Tel Aviv',
        address: 'Main St',
        status: 'Active',
        usageType: 'Residential',
        occupancyRate: 1,
        purchaseYear: 2020,
        currency: 'NIS',
        purchasePrice: 100,
        purchasePriceNIS: 100,
        purchaseExchangeRate: 1,
        currentValue: 120,
        pensionFundType: null,
        pensionProvider: null,
        pensionBalance: null,
        pensionVesting: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ownerships: [],
        units: [],
        loans: [],
        transactions: [],
        bankAccounts: [],
      },
    ]);

    const result = await assetService.getAllAssets('u1');

    expect(prisma.asset.findMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
      include: expect.any(Object),
      orderBy: { updatedAt: 'desc' },
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('a1');
  });

  it('createAsset normalizes asset type and sets defaults', async () => {
    (prisma.asset.create as any).mockResolvedValue({
      id: 'a2',
      userId: 'u1',
      name: 'New Asset',
      type: 'RESIDENTIAL',
      country: null,
      city: null,
      address: null,
      status: null,
      usageType: null,
      occupancyRate: null,
      pensionFundType: null,
      pensionProvider: null,
      pensionBalance: null,
      pensionVesting: null,
      purchaseYear: null,
      currency: 'USD',
      purchasePrice: 50,
      purchasePriceNIS: 180,
      purchaseExchangeRate: 3.6,
      currentValue: 80,
      createdAt: new Date(),
      updatedAt: new Date(),
      ownerships: [],
      units: [],
      loans: [],
      transactions: [],
      bankAccounts: [],
    });

    const payload = {
      name: 'New Asset',
      type: 'residential',
      currency: 'USD',
      purchasePrice: 50,
      purchasePriceNIS: 180,
      purchaseExchangeRate: 3.6,
      currentValue: 80,
    };

    const created = await assetService.createAsset(payload, 'u1');

    expect(prisma.asset.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'u1',
        name: 'New Asset',
        type: 'RESIDENTIAL',
        currency: 'USD',
        purchasePrice: 50,
        purchasePriceNIS: 180,
        purchaseExchangeRate: 3.6,
        currentValue: 80,
      }),
      include: expect.any(Object),
    });
    expect(created.type).toBe('RESIDENTIAL');
  });

  it('getAssetById scopes lookup to the current user', async () => {
    (prisma.asset.findFirst as any).mockResolvedValue(null);

    const result = await assetService.getAssetById('asset-1', 'user-1');

    expect(prisma.asset.findFirst).toHaveBeenCalledWith({
      where: { id: 'asset-1', userId: 'user-1' },
      include: expect.any(Object),
    });
    expect(result).toBeNull();
  });

  it('createAsset uses purchase price as current value fallback', async () => {
    (prisma.asset.create as any).mockResolvedValue({
      id: 'a4',
      userId: 'u1',
      name: 'Vacant Asset',
      type: 'RESIDENTIAL',
      country: null,
      city: null,
      address: null,
      status: null,
      usageType: null,
      occupancyRate: null,
      pensionFundType: null,
      pensionProvider: null,
      pensionBalance: null,
      pensionVesting: null,
      purchaseYear: null,
      currency: 'NIS',
      purchasePrice: 500,
      purchasePriceNIS: null,
      purchaseExchangeRate: null,
      currentValue: 500,
      createdAt: new Date(),
      updatedAt: new Date(),
      ownerships: [],
      units: [],
      loans: [],
      transactions: [],
      bankAccounts: [],
    });

    await assetService.createAsset(
      {
        name: 'Vacant Asset',
        type: 'residential',
        currency: 'NIS',
        purchasePrice: 500,
        currentValue: 0,
      },
      'u1',
    );

    expect(prisma.asset.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        purchasePrice: 500,
        currentValue: 500,
      }),
      include: expect.any(Object),
    });
  });

  it('updateAsset applies partial fields and respects userId filter', async () => {
    (prisma.asset.update as any).mockResolvedValue({
      id: 'a3',
      userId: 'u2',
      name: 'Updated',
      type: 'COMMERCIAL',
      country: 'USA',
      city: 'NYC',
      address: 'Wall St',
      status: 'Active',
      usageType: 'Office',
      occupancyRate: 0.9,
      pensionFundType: null,
      pensionProvider: null,
      pensionBalance: null,
      pensionVesting: null,
      purchaseYear: 2019,
      currency: 'EUR',
      purchasePrice: 200,
      purchasePriceNIS: 760,
      purchaseExchangeRate: 3.8,
      currentValue: 250,
      createdAt: new Date(),
      updatedAt: new Date(),
      ownerships: [],
      units: [],
      loans: [],
      transactions: [],
      bankAccounts: [],
    });

    const result = await assetService.updateAsset(
      'a3',
      {
        name: 'Updated',
        type: 'commercial',
        currency: 'EUR',
        purchasePriceNIS: 760,
        purchaseExchangeRate: 3.8,
      },
      'u2',
    );

    expect(prisma.asset.update).toHaveBeenCalledWith({
      where: { id: 'a3', userId: 'u2' },
      data: expect.objectContaining({
        name: 'Updated',
        type: 'COMMERCIAL',
        currency: 'EUR',
        purchasePriceNIS: 760,
        purchaseExchangeRate: 3.8,
      }),
      include: expect.any(Object),
    });
    expect(result.name).toBe('Updated');
  });

  it('does not overwrite current value with zero on update', async () => {
    (prisma.asset.update as any).mockResolvedValue({
      id: 'a5',
      userId: 'u2',
      name: 'Existing Asset',
      type: 'COMMERCIAL',
      country: 'Israel',
      city: null,
      address: null,
      status: null,
      usageType: null,
      occupancyRate: null,
      pensionFundType: null,
      pensionProvider: null,
      pensionBalance: null,
      pensionVesting: null,
      purchaseYear: null,
      currency: 'NIS',
      purchasePrice: 100,
      purchasePriceNIS: null,
      purchaseExchangeRate: null,
      currentValue: 250,
      createdAt: new Date(),
      updatedAt: new Date(),
      ownerships: [],
      units: [],
      loans: [],
      transactions: [],
      bankAccounts: [],
    });

    await assetService.updateAsset('a5', { currentValue: 0 }, 'u2');

    expect((prisma.asset.update as any).mock.calls[0][0].data).not.toHaveProperty('currentValue');
  });

  it('deleteAsset scopes deletion to the current user', async () => {
    (prisma.asset.delete as any).mockResolvedValue({ id: 'asset-1' });

    await assetService.deleteAsset('asset-1', 'user-1');

    expect(prisma.asset.delete).toHaveBeenCalledWith({
      where: { id: 'asset-1', userId: 'user-1' },
    });
  });
});
