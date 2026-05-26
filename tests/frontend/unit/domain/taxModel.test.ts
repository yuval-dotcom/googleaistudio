import { describe, expect, it } from 'vitest';
import { calculateTaxSummary } from '../../../../models/domain/taxModel';

describe('taxModel', () => {
  it('uses carried losses before calculating estimated tax', () => {
    const summary = calculateTaxSummary({
      profile: {
        country: 'IL',
        taxRatePercent: 25,
        lossCarryForward: 6000,
      },
      income: 10000,
      deductibleExpenses: 2000,
    });

    expect(summary).toEqual({
      profitBeforeLosses: 8000,
      taxableProfit: 2000,
      estimatedTax: 500,
      remainingLossCarryForward: 0,
    });
  });

  it('carries losses forward when the asset is still losing money', () => {
    const summary = calculateTaxSummary({
      profile: {
        country: 'DE',
        taxRatePercent: 30,
        lossCarryForward: 1000,
      },
      income: 3000,
      deductibleExpenses: 5000,
    });

    expect(summary.taxableProfit).toBe(0);
    expect(summary.estimatedTax).toBe(0);
    expect(summary.remainingLossCarryForward).toBe(3000);
  });
});
