import type { AssetTaxProfile } from './assetModel';

export interface TaxSummaryInput {
  profile: AssetTaxProfile;
  income: number;
  deductibleExpenses: number;
}

export interface TaxSummary {
  profitBeforeLosses: number;
  taxableProfit: number;
  estimatedTax: number;
  remainingLossCarryForward: number;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateTaxSummary(input: TaxSummaryInput): TaxSummary {
  const profitBeforeLosses = roundMoney(input.income - input.deductibleExpenses);
  const taxableProfit = roundMoney(Math.max(0, profitBeforeLosses - input.profile.lossCarryForward));
  const estimatedTax = roundMoney(taxableProfit * (input.profile.taxRatePercent / 100));
  const remainingLossCarryForward =
    profitBeforeLosses >= 0
      ? roundMoney(Math.max(0, input.profile.lossCarryForward - profitBeforeLosses))
      : roundMoney(input.profile.lossCarryForward + Math.abs(profitBeforeLosses));

  return {
    profitBeforeLosses,
    taxableProfit,
    estimatedTax,
    remainingLossCarryForward,
  };
}
