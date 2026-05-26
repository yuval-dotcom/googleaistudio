import { describe, expect, it } from 'vitest';
import {
  getPartnerEffectiveOwnership,
  resolveEffectiveOwnership,
  validateAssetOwnership,
  validateCompanyOwnership,
  type CompanyEntity,
  type OwnershipEntry,
} from '../../../../models/domain/ownershipModel';

describe('ownershipModel', () => {
  const companies: CompanyEntity[] = [
    {
      id: 'company-a',
      name: 'Family Holdings',
      owners: [
        { partnerId: 'yuval', percentage: 60 },
        { partnerId: 'partner-1', percentage: 40 },
      ],
    },
  ];

  it('validates that asset ownership must add up to 100%', () => {
    const owners: OwnershipEntry[] = [
      { ownerType: 'partner', ownerId: 'yuval', percentage: 70 },
      { ownerType: 'partner', ownerId: 'partner-1', percentage: 20 },
    ];

    const validation = validateAssetOwnership(owners);

    expect(validation.isComplete).toBe(false);
    expect(validation.missingPercentage).toBe(10);
    expect(validation.errors.join(' ')).toMatch(/missing 10%/i);
  });

  it('validates company ownership independently', () => {
    const validation = validateCompanyOwnership({
      id: 'company-b',
      name: 'Incomplete Company',
      owners: [{ partnerId: 'yuval', percentage: 90 }],
    });

    expect(validation.isComplete).toBe(false);
    expect(validation.missingPercentage).toBe(10);
  });

  it('resolves direct and company ownership into partner-level ownership', () => {
    const assetOwners: OwnershipEntry[] = [
      { ownerType: 'company', ownerId: 'company-a', percentage: 50 },
      { ownerType: 'partner', ownerId: 'partner-2', percentage: 50 },
    ];

    const result = resolveEffectiveOwnership(assetOwners, companies);

    expect(result.validation.isComplete).toBe(true);
    expect(getPartnerEffectiveOwnership('yuval', assetOwners, companies)).toBe(30);
    expect(result.shares).toEqual([
      { partnerId: 'partner-2', percentage: 50, sourceOwnerIds: ['partner-2'] },
      { partnerId: 'yuval', percentage: 30, sourceOwnerIds: ['company-a'] },
      { partnerId: 'partner-1', percentage: 20, sourceOwnerIds: ['company-a'] },
    ]);
  });
});
