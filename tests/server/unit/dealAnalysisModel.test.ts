import { describe, expect, it } from 'vitest';
import { computeAdvancedDealMetrics } from '../../../server/services/dealAnalysisModel.ts';

describe('dealAnalysisModel', () => {
  it('calculates core investment metrics, leverage, FX impact and scenarios', () => {
    const metrics = computeAdvancedDealMetrics({
      country: 'DE',
      currency: 'EUR',
      purchasePrice: 1_000_000,
      equityAmount: 300_000,
      loanAmount: 700_000,
      interestRate: 5,
      amortizationYears: 25,
      holdYears: 5,
      expectedRent: 90_000,
      expectedOccupancy: 0.95,
      operatingExpenses: 20_000,
      acquisitionCosts: 30_000,
      saleCosts: 25_000,
      capexReserve: 5_000,
      rentGrowthRate: 2,
      expenseGrowthRate: 2,
      exitCapRate: 6,
      incomeTaxRate: 25,
      purchaseExchangeRate: 3.8,
      currentExchangeRate: 3.5,
    });

    expect(metrics.grossPotentialIncome).toBe(90_000);
    expect(metrics.effectiveGrossIncome).toBe(85_500);
    expect(metrics.noi).toBe(60_500);
    expect(metrics.capRate).toBe(6.05);
    expect(metrics.totalCashInvested).toBe(330_000);
    expect(metrics.ltv).toBe(70);
    expect(metrics.dscr).toBeGreaterThan(1.2);
    expect(metrics.irr).not.toBeNull();
    expect(metrics.fxChangePct).toBeCloseTo(-7.89, 1);
    expect(metrics.fxImpactOnPurchaseBasis).toBe(-300_000);
    expect(metrics.cashFlow).toHaveLength(5);
    expect(metrics.scenarios).toHaveLength(3);
    expect(metrics.scenarios.find((scenario) => scenario.name === 'downside')?.noi).toBeLessThan(metrics.noi);
    expect(metrics.scenarios.find((scenario) => scenario.name === 'upside')?.noi).toBeGreaterThan(metrics.noi);
  });

  it('handles zero and missing values without NaN and reports validation warnings', () => {
    const metrics = computeAdvancedDealMetrics({
      purchasePrice: 0,
      equityAmount: 0,
      loanAmount: 0,
      expectedRent: 0,
      expectedOccupancy: 1,
      operatingExpenses: 0,
      holdYears: 0,
    });

    expect(metrics.cashFlow).toHaveLength(1);
    expect(metrics.capRate).toBe(0);
    expect(metrics.cashOnCashAfterDebt).toBe(0);
    expect(metrics.dscr).toBeNull();
    expect(metrics.irr).toBeNull();
    expect(metrics.fxChangePct).toBeNull();
    expect(metrics.warnings).toContain('Purchase price must be greater than zero.');
    expect(metrics.warnings).toContain('Equity must be greater than zero.');
    expect(JSON.stringify(metrics)).not.toContain('NaN');
  });

  it('supports explicit annual debt service and detects thin debt coverage', () => {
    const metrics = computeAdvancedDealMetrics({
      purchasePrice: 500_000,
      equityAmount: 100_000,
      loanAmount: 400_000,
      annualDebtService: 45_000,
      expectedRent: 55_000,
      expectedOccupancy: 1,
      operatingExpenses: 12_000,
    });

    expect(metrics.annualDebtService).toBe(45_000);
    expect(metrics.dscr).toBeCloseTo(0.96, 2);
    expect(metrics.cashFlowAfterTax).toBeLessThan(0);
    expect(metrics.warnings).toContain('Debt coverage is thin: DSCR is below 1.20x.');
    expect(metrics.warnings).toContain('Projected annual cash flow after debt is negative.');
  });
});
