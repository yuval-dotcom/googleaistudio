export type OwnerType = 'partner' | 'company';

export interface PartnerEntity {
  id: string;
  displayName: string;
  userId?: string | null;
  email?: string;
}

export interface CompanyOwner {
  partnerId: string;
  percentage: number;
}

export interface CompanyEntity {
  id: string;
  name: string;
  owners: CompanyOwner[];
}

export interface OwnershipEntry {
  ownerType: OwnerType;
  ownerId: string;
  percentage: number;
}

export interface OwnershipValidation {
  totalPercentage: number;
  isComplete: boolean;
  missingPercentage: number;
  overagePercentage: number;
  errors: string[];
  warnings: string[];
}

export interface ResolvedPartnerOwnership {
  partnerId: string;
  percentage: number;
  sourceOwnerIds: string[];
}

export interface EffectiveOwnershipResult {
  shares: ResolvedPartnerOwnership[];
  validation: OwnershipValidation;
  errors: string[];
  warnings: string[];
}

const OWNERSHIP_TARGET = 100;
const DEFAULT_TOLERANCE = 0.0001;

function roundPercentage(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function addShare(
  shares: Map<string, ResolvedPartnerOwnership>,
  partnerId: string,
  percentage: number,
  sourceOwnerId: string,
) {
  const existing = shares.get(partnerId);
  if (existing) {
    existing.percentage = roundPercentage(existing.percentage + percentage);
    existing.sourceOwnerIds = Array.from(new Set([...existing.sourceOwnerIds, sourceOwnerId]));
    return;
  }

  shares.set(partnerId, {
    partnerId,
    percentage: roundPercentage(percentage),
    sourceOwnerIds: [sourceOwnerId],
  });
}

export function validatePercentageTotal(
  entries: Array<{ percentage: number }>,
  label: string,
  tolerance = DEFAULT_TOLERANCE,
): OwnershipValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const total = roundPercentage(entries.reduce((sum, entry) => sum + Number(entry.percentage || 0), 0));

  entries.forEach((entry, index) => {
    if (!Number.isFinite(entry.percentage)) {
      errors.push(`${label} ownership entry ${index + 1} has an invalid percentage.`);
    }
    if (entry.percentage < 0) {
      errors.push(`${label} ownership entry ${index + 1} cannot be negative.`);
    }
  });

  if (entries.length === 0) {
    warnings.push(`${label} has no ownership entries.`);
  }

  const missing = Math.max(0, roundPercentage(OWNERSHIP_TARGET - total));
  const overage = Math.max(0, roundPercentage(total - OWNERSHIP_TARGET));
  const isComplete = errors.length === 0 && Math.abs(total - OWNERSHIP_TARGET) <= tolerance;

  if (!isComplete && missing > tolerance) {
    errors.push(`${label} ownership is missing ${missing}%.`);
  }
  if (!isComplete && overage > tolerance) {
    errors.push(`${label} ownership exceeds 100% by ${overage}%.`);
  }

  return {
    totalPercentage: total,
    isComplete,
    missingPercentage: missing,
    overagePercentage: overage,
    errors,
    warnings,
  };
}

export function validateAssetOwnership(entries: OwnershipEntry[]): OwnershipValidation {
  return validatePercentageTotal(entries, 'Asset');
}

export function validateCompanyOwnership(company: CompanyEntity): OwnershipValidation {
  return validatePercentageTotal(company.owners, `Company ${company.name}`);
}

export function resolveEffectiveOwnership(
  assetOwners: OwnershipEntry[],
  companies: CompanyEntity[],
): EffectiveOwnershipResult {
  const companyById = new Map(companies.map((company) => [company.id, company]));
  const shares = new Map<string, ResolvedPartnerOwnership>();
  const assetValidation = validateAssetOwnership(assetOwners);
  const errors = [...assetValidation.errors];
  const warnings = [...assetValidation.warnings];

  for (const owner of assetOwners) {
    if (owner.ownerType === 'partner') {
      addShare(shares, owner.ownerId, owner.percentage, owner.ownerId);
      continue;
    }

    const company = companyById.get(owner.ownerId);
    if (!company) {
      errors.push(`Company owner ${owner.ownerId} was not found.`);
      continue;
    }

    const companyValidation = validateCompanyOwnership(company);
    errors.push(...companyValidation.errors);
    warnings.push(...companyValidation.warnings);

    for (const companyOwner of company.owners) {
      const effectivePercentage = (owner.percentage * companyOwner.percentage) / 100;
      addShare(shares, companyOwner.partnerId, effectivePercentage, company.id);
    }
  }

  return {
    shares: Array.from(shares.values()).sort((a, b) => b.percentage - a.percentage),
    validation: assetValidation,
    errors,
    warnings,
  };
}

export function getPartnerEffectiveOwnership(
  partnerId: string,
  assetOwners: OwnershipEntry[],
  companies: CompanyEntity[],
): number {
  const ownership = resolveEffectiveOwnership(assetOwners, companies);
  return ownership.shares.find((share) => share.partnerId === partnerId)?.percentage ?? 0;
}
