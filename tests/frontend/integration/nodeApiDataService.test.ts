import { describe, it, expect, beforeEach, vi } from 'vitest';
import { nodeApiDataService } from '../../../services/nodeApiDataService';
import * as nodeAuth from '../../../services/nodeAuthService';

vi.mock('../../../services/nodeAuthService', () => ({
  getToken: vi.fn(),
}));

describe('nodeApiDataService', () => {
  beforeEach(() => {
    vi.mocked(nodeAuth.getToken).mockReturnValue('fake-token');
    vi.clearAllMocks();
  });

  describe('getProperties', () => {
    it('maps API assets to Property shape', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            id: 'a1',
            name: 'Building A',
            type: 'Residential',
            currency: 'USD',
            purchasePrice: 100,
            purchasePriceNIS: 350,
            purchaseExchangeRate: 3.5,
            currentValue: 120,
            units: [{ id: 'u1', description: 'Unit 1', sizeSqm: 50 }],
          },
        ],
      }));
      const list = await nodeApiDataService.getProperties();
      expect(list).toHaveLength(1);
      expect(list[0].id).toBe('a1');
      expect(list[0].address).toBe('Building A');
      expect(list[0].currency).toBe('USD');
      expect(list[0].purchasePrice).toBe(100);
      expect(list[0].purchasePriceNIS).toBe(350);
      expect(list[0].purchaseExchangeRate).toBe(3.5);
      expect(list[0].marketValue).toBe(120);
      expect(list[0].units).toHaveLength(1);
      expect(list[0].units[0].name).toBe('Unit 1');
    });

    it('uses purchase price when API current value is missing or zero', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            id: 'a1',
            name: 'Vacant Asset',
            type: 'Residential',
            currency: 'NIS',
            purchasePrice: 500,
            currentValue: 0,
            units: [],
          },
        ],
      }));

      const list = await nodeApiDataService.getProperties();

      expect(list[0].marketValue).toBe(500);
    });

    it('maps Prisma enum asset types to UI property types', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          { id: 'a1', name: 'Commercial Asset', type: 'COMMERCIAL', currency: 'NIS', purchasePrice: 100, currentValue: 100 },
          { id: 'a2', name: 'Land Asset', type: 'LAND', currency: 'NIS', purchasePrice: 100, currentValue: 100 },
          { id: 'a3', name: 'Foreign Asset', type: 'FOREIGN', currency: 'NIS', purchasePrice: 100, currentValue: 100 },
        ],
      }));

      const list = await nodeApiDataService.getProperties();

      expect(list.map((property) => property.type)).toEqual(['Commercial', 'Land', 'Foreign']);
    });

    it('marks only the primary ownership as the viewer ownership', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            id: 'a1',
            name: 'Imported Asset',
            type: 'Commercial',
            currency: 'NIS',
            purchasePrice: 100,
            currentValue: 100,
            ownerships: [
              { id: 'own-1', entityName: 'Family Company', percentage: 0.4 },
              { id: 'own-2', entityName: 'שותפים אחרים', percentage: 0.6 },
            ],
            units: [],
          },
        ],
      }));

      const list = await nodeApiDataService.getProperties();

      expect(list[0].partners).toEqual([
        { uid: 'own-1', name: 'Family Company', percentage: 40, hasAccess: true },
        { uid: 'own-2', name: 'שותפים אחרים', percentage: 60, hasAccess: false },
      ]);
    });

    it('throws on 401', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));
      await expect(nodeApiDataService.getProperties()).rejects.toThrow(/Unauthorized/i);
    });
  });

  describe('getTransactions', () => {
    it('maps API transactions to Transaction shape', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          { id: 't1', assetId: 'a1', date: '2024-01-01', amount: 1000, type: 'INCOME', description: 'Rent' },
        ],
      }));
      const list = await nodeApiDataService.getTransactions();
      expect(list).toHaveLength(1);
      expect(list[0].id).toBe('t1');
      expect(list[0].propertyId).toBe('a1');
      expect(list[0].amount).toBe(1000);
      expect(list[0].type).toBe('income');
      expect(list[0].category).toBe('Rent');
      expect(list[0].notes).toBe('Rent');
    });

    it('throws on 401', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));
      await expect(nodeApiDataService.getTransactions()).rejects.toThrow(/Unauthorized/i);
    });

    it('sends free-text notes as the transaction description', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          id: 't2',
          assetId: 'a1',
          date: '2024-01-01',
          amount: 250,
          type: 'EXPENSE',
          description: 'Paid by one partner',
        }),
      });
      vi.stubGlobal('fetch', fetchMock);

      await nodeApiDataService.addTransaction({
        propertyId: 'a1',
        amount: 250,
        type: 'expense',
        category: 'Maintenance',
        notes: 'Paid by one partner',
        date: '2024-01-01',
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [, init] = fetchMock.mock.calls[0];
      const body = JSON.parse(String(init.body));
      expect(body.description).toBe('Paid by one partner');
      expect(body.type).toBe('EXPENSE');
    });
  });

  describe('getCompanies', () => {
    it('returns empty array', async () => {
      const list = await nodeApiDataService.getCompanies();
      expect(list).toEqual([]);
    });
  });

  describe('document links', () => {
    it('requests a signed document URL with the auth token', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ url: '/uploads/contract.pdf' }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const url = await nodeApiDataService.getSignedUrl('uploads/contract.pdf');

      expect(fetchMock).toHaveBeenCalledWith(
        '/api/upload/sign?path=uploads%2Fcontract.pdf',
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer fake-token' }),
        })
      );
      expect(url).toMatch(/\/uploads\/contract\.pdf$/);
    });

    it('deletes an uploaded document with the auth token', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ ok: true }),
      });
      vi.stubGlobal('fetch', fetchMock);

      await expect(
        nodeApiDataService.deleteStorageFile({ path: 'uploads/contract.pdf' })
      ).resolves.toBe(true);

      expect(fetchMock).toHaveBeenCalledWith(
        '/api/upload?path=uploads%2Fcontract.pdf',
        expect.objectContaining({
          method: 'DELETE',
          headers: expect.objectContaining({ Authorization: 'Bearer fake-token' }),
        })
      );
    });
  });

  describe('updateProperty', () => {
    it('sends currency and purchase NIS basis in update payload', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({}),
      });
      vi.stubGlobal('fetch', fetchMock);

      await nodeApiDataService.updateProperty({
        id: 'a1',
        userId: 'u1',
        address: 'New Address',
        country: 'Germany',
        type: 'Commercial',
        currency: 'EUR',
        purchasePrice: 100,
        purchasePriceNIS: 380,
        purchaseExchangeRate: 3.8,
        marketValue: 120,
        incomeTaxRate: 0,
        propertyTaxRate: 0,
      } as any);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [, init] = fetchMock.mock.calls[0];
      const body = JSON.parse(String(init.body));
      expect(body.country).toBe('Germany');
      expect(body.currency).toBe('EUR');
      expect(body.purchasePriceNIS).toBe(380);
      expect(body.purchaseExchangeRate).toBe(3.8);
      expect(body.name).toBe('New Address');
    });

    it('sends purchase price as current value fallback in update payload', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({}),
      });
      vi.stubGlobal('fetch', fetchMock);

      await nodeApiDataService.updateProperty({
        id: 'a1',
        userId: 'u1',
        address: 'Vacant Asset',
        country: 'Israel',
        type: 'Residential',
        currency: 'NIS',
        purchasePrice: 500,
        marketValue: 0,
        incomeTaxRate: 0,
        propertyTaxRate: 0,
      } as any);

      const [, init] = fetchMock.mock.calls[0];
      const body = JSON.parse(String(init.body));
      expect(body.currentValue).toBe(500);
    });
  });

  describe('addProperty', () => {
    it('sends currency and purchase NIS basis in create payload', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          id: 'a2',
          name: 'Berlin Unit',
          type: 'Commercial',
          country: 'Germany',
          currency: 'EUR',
          purchasePrice: 200,
          purchasePriceNIS: 810,
          purchaseExchangeRate: 4.05,
          currentValue: 230,
        }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const created = await nodeApiDataService.addProperty({
        userId: 'u1',
        address: 'Berlin Unit',
        country: 'Germany',
        type: 'Commercial',
        currency: 'EUR',
        purchasePrice: 200,
        purchasePriceNIS: 810,
        purchaseExchangeRate: 4.05,
        marketValue: 230,
        incomeTaxRate: 0,
        propertyTaxRate: 0,
      } as any);

      const [, init] = fetchMock.mock.calls[0];
      const body = JSON.parse(String(init.body));
      expect(body.currency).toBe('EUR');
      expect(body.purchasePriceNIS).toBe(810);
      expect(body.purchaseExchangeRate).toBe(4.05);
      expect(created.currency).toBe('EUR');
      expect(created.purchasePriceNIS).toBe(810);
      expect(created.purchaseExchangeRate).toBe(4.05);
    });

    it('sends purchase price as current value fallback in create payload', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          id: 'a3',
          name: 'Vacant Asset',
          type: 'Residential',
          country: 'Israel',
          currency: 'NIS',
          purchasePrice: 500,
          currentValue: 500,
        }),
      });
      vi.stubGlobal('fetch', fetchMock);

      await nodeApiDataService.addProperty({
        userId: 'u1',
        address: 'Vacant Asset',
        country: 'Israel',
        type: 'Residential',
        currency: 'NIS',
        purchasePrice: 500,
        marketValue: 0,
        incomeTaxRate: 0,
        propertyTaxRate: 0,
      } as any);

      const [, init] = fetchMock.mock.calls[0];
      const body = JSON.parse(String(init.body));
      expect(body.currentValue).toBe(500);
    });
  });
});
