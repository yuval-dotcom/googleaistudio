import { describe, expect, it } from 'vitest';
import {
  getAvailablePortfolioScopes,
  resolveScopeAssetRows,
  type PortfolioScope,
} from '../../../../models/domain/portfolioScopeModel';
import type { DomainAsset } from '../../../../models/domain/assetModel';
import type { CompanyEntity, PartnerEntity } from '../../../../models/domain/ownershipModel';

describe('portfolioScopeModel', () => {
  const partners: PartnerEntity[] = [
    { id: 'yuval', displayName: 'Yuval', userId: 'user-1' },
    { id: 'partner-1', displayName: 'Partner One' },
    { id: 'partner-2', displayName: 'Partner Two' },
  ];

  const companies: CompanyEntity[] = [
    {
      id: 'company-a',
      name: 'Family Holdings',
      owners: [
        { partnerId: 'yuval', percentage: 60 },
        { partnerId: 'partner-1', percentage: 40 },
      ],
    },
    {
      id: 'company-b',
      name: 'Partner Company',
      owners: [{ partnerId: 'partner-2', percentage: 100 }],
    },
  ];

  const assets: DomainAsset[] = [
    {
      id: 'asset-1',
      name: 'Retail Center',
      country: 'IL',
      currency: 'NIS',
      type: 'commercial',
      status: 'active',
      estimatedValue: 1_000_000,
      ownership: [
        { ownerType: 'company', ownerId: 'company-a', percentage: 50 },
        { ownerType: 'partner', ownerId: 'partner-2', percentage: 50 },
      ],
      units: [],
    },
    {
      id: 'asset-2',
      name: 'Personal Apartment',
      country: 'US',
      currency: 'USD',
      type: 'residential',
      status: 'active',
      estimatedValue: 400_000,
      ownership: [{ ownerType: 'partner', ownerId: 'yuval', percentage: 100 }],
      units: [],
    },
  ];

  it('creates personal, company, and admin scopes', () => {
    const scopes = getAvailablePortfolioScopes({
      viewerPartnerId: 'yuval',
      partners,
      companies,
      isAdmin: true,
    });

    expect(scopes.map((scope) => scope.key)).toEqual([
      'personal:yuval',
      'company:company-a',
      'admin_all',
      'admin_partner:yuval',
      'admin_partner:partner-1',
      'admin_partner:partner-2',
    ]);
  });

  it('resolves a personal scope using direct and indirect ownership', () => {
    const scope: PortfolioScope = { type: 'personal', partnerId: 'yuval' };

    expect(resolveScopeAssetRows(scope, assets, companies)).toEqual([
      {
        assetId: 'asset-2',
        assetName: 'Personal Apartment',
        country: 'US',
        status: 'active',
        ownershipPercentage: 100,
        estimatedValueShare: 400_000,
      },
      {
        assetId: 'asset-1',
        assetName: 'Retail Center',
        country: 'IL',
        status: 'active',
        ownershipPercentage: 30,
        estimatedValueShare: 300_000,
      },
    ]);
  });

  it('resolves a company scope by the viewer relative ownership through the company', () => {
    const scope: PortfolioScope = { type: 'company', companyId: 'company-a', viewerPartnerId: 'yuval' };

    expect(resolveScopeAssetRows(scope, assets, companies)).toEqual([
      {
        assetId: 'asset-1',
        assetName: 'Retail Center',
        country: 'IL',
        status: 'active',
        ownershipPercentage: 30,
        estimatedValueShare: 300_000,
      },
    ]);
  });
});
