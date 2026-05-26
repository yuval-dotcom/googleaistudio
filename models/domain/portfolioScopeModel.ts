import type { DomainAsset } from './assetModel';
import type { CompanyEntity, PartnerEntity } from './ownershipModel';
import { resolveEffectiveOwnership } from './ownershipModel';

export type PortfolioScope =
  | { type: 'personal'; partnerId: string }
  | { type: 'company'; companyId: string; viewerPartnerId?: string }
  | { type: 'admin_all' }
  | { type: 'admin_partner'; partnerId: string };

export interface PortfolioScopeOption {
  key: string;
  label: string;
  scope: PortfolioScope;
}

export interface ScopedAssetRow {
  assetId: string;
  assetName: string;
  country: DomainAsset['country'];
  status: DomainAsset['status'];
  ownershipPercentage: number;
  estimatedValueShare: number;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function scopeKey(scope: PortfolioScope): string {
  switch (scope.type) {
    case 'personal':
      return `personal:${scope.partnerId}`;
    case 'company':
      return `company:${scope.companyId}`;
    case 'admin_partner':
      return `admin_partner:${scope.partnerId}`;
    case 'admin_all':
      return 'admin_all';
  }
}

export function getAvailablePortfolioScopes(input: {
  viewerPartnerId: string;
  partners: PartnerEntity[];
  companies: CompanyEntity[];
  isAdmin?: boolean;
}): PortfolioScopeOption[] {
  const viewer = input.partners.find((partner) => partner.id === input.viewerPartnerId);
  const options: PortfolioScopeOption[] = [
    {
      key: `personal:${input.viewerPartnerId}`,
      label: viewer ? viewer.displayName : 'My portfolio',
      scope: { type: 'personal', partnerId: input.viewerPartnerId },
    },
  ];

  input.companies
    .filter((company) => company.owners.some((owner) => owner.partnerId === input.viewerPartnerId && owner.percentage > 0))
    .forEach((company) => {
      options.push({
        key: `company:${company.id}`,
        label: company.name,
        scope: { type: 'company', companyId: company.id, viewerPartnerId: input.viewerPartnerId },
      });
    });

  if (input.isAdmin) {
    options.push({
      key: 'admin_all',
      label: 'All partners',
      scope: { type: 'admin_all' },
    });

    input.partners.forEach((partner) => {
      options.push({
        key: `admin_partner:${partner.id}`,
        label: partner.displayName,
        scope: { type: 'admin_partner', partnerId: partner.id },
      });
    });
  }

  return options;
}

export function resolveScopeAssetRows(
  scope: PortfolioScope,
  assets: DomainAsset[],
  companies: CompanyEntity[],
): ScopedAssetRow[] {
  return assets
    .map((asset) => {
      const ownership = resolveEffectiveOwnership(asset.ownership, companies);
      let ownershipPercentage = 0;

      if (scope.type === 'admin_all') {
        ownershipPercentage = 100;
      } else if (scope.type === 'company') {
        const company = companies.find((candidate) => candidate.id === scope.companyId);
        const companyAssetShare =
          asset.ownership.find((owner) => owner.ownerType === 'company' && owner.ownerId === scope.companyId)?.percentage ?? 0;
        const viewerCompanyShare = scope.viewerPartnerId
          ? company?.owners.find((owner) => owner.partnerId === scope.viewerPartnerId)?.percentage ?? 0
          : 100;
        ownershipPercentage = roundMoney((companyAssetShare * viewerCompanyShare) / 100);
      } else {
        const partnerId = scope.type === 'personal' ? scope.partnerId : scope.partnerId;
        ownershipPercentage = ownership.shares.find((share) => share.partnerId === partnerId)?.percentage ?? 0;
      }

      return {
        assetId: asset.id,
        assetName: asset.name,
        country: asset.country,
        status: asset.status,
        ownershipPercentage,
        estimatedValueShare: roundMoney(((asset.estimatedValue ?? 0) * ownershipPercentage) / 100),
      };
    })
    .filter((asset) => asset.ownershipPercentage > 0)
    .sort((a, b) => a.assetName.localeCompare(b.assetName));
}

export function findPortfolioScopeOption(options: PortfolioScopeOption[], key: string): PortfolioScopeOption {
  return options.find((option) => option.key === key) ?? options[0];
}

export function toPortfolioScopeKey(scope: PortfolioScope): string {
  return scopeKey(scope);
}
