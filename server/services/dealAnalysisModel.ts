export type SupportedDealCountry = 'IL' | 'US' | 'DE';
export type DealDecision = 'BUY' | 'CHECK' | 'AVOID';

export interface DealAnalysisInput {
  country?: string | null;
  currency?: string | null;
  purchasePrice: number;
  equityAmount: number;
  loanAmount?: number | null;
  interestRate?: number | null;
  holdYears?: number | null;
  amortizationYears?: number | null;
  annualDebtService?: number | null;
  expectedRent?: number | null;
  expectedOccupancy?: number | null;
  operatingExpenses?: number | null;
  acquisitionCosts?: number | null;
  saleCosts?: number | null;
  capexReserve?: number | null;
  rentGrowthRate?: number | null;
  expenseGrowthRate?: number | null;
  exitCapRate?: number | null;
  terminalValue?: number | null;
  incomeTaxRate?: number | null;
  purchaseExchangeRate?: number | null;
  currentExchangeRate?: number | null;
}

export interface DealCashFlowYear {
  year: number;
  revenue: number;
  expenses: number;
  capexReserve: number;
  noi: number;
  debtService: number;
  tax: number;
  cashFlowAfterTax: number;
  terminalValue: number;
  netSaleProceeds: number;
  totalCashFlow: number;
}

export interface DealScenarioMetrics {
  name: 'downside' | 'base' | 'upside';
  noi: number;
  capRate: number;
  cashOnCashAfterDebt: number;
  dscr: number | null;
  irr: number | null;
}

export interface NumericDealMetrics {
  grossPotentialIncome: number;
  effectiveGrossIncome: number;
  operatingExpenses: number;
  capexReserve: number;
  noi: number;
  capRate: number;
  totalCashInvested: number;
  annualDebtService: number;
  cashFlowBeforeTax: number;
  taxEstimate: number;
  cashFlowAfterTax: number;
  cashOnCash: number;
  cashOnCashAfterDebt: number;
  ltv: number;
  debtYield: number | null;
  dscr: number | null;
  irr: number | null;
  terminalValue: number;
  netSaleProceeds: number;
  fxChangePct: number | null;
  fxImpactOnPurchaseBasis: number | null;
  score: number;
  decision: DealDecision;
  warnings: string[];
  cashFlow: DealCashFlowYear[];
  scenarios: DealScenarioMetrics[];
}

const DEFAULT_HOLD_YEARS = 5;

function num(value: number | null | undefined, fallback = 0): number {
  return Number.isFinite(value) ? Number(value) : fallback;
}

function pct(value: number | null | undefined): number {
  return num(value) / 100;
}

function round(value: number | null): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function annualDebtPayment(input: DealAnalysisInput): number {
  const explicit = num(input.annualDebtService);
  if (explicit > 0) return explicit;

  const loan = num(input.loanAmount);
  const annualRate = pct(input.interestRate);
  if (loan <= 0 || annualRate <= 0) return 0;

  const amortizationYears = num(input.amortizationYears);
  if (amortizationYears <= 0) return loan * annualRate;

  const monthlyRate = annualRate / 12;
  const months = Math.max(1, Math.round(amortizationYears * 12));
  const monthlyPayment = loan * (monthlyRate / (1 - (1 + monthlyRate) ** -months));
  return monthlyPayment * 12;
}

function remainingLoanBalance(input: DealAnalysisInput, yearsElapsed: number): number {
  const loan = num(input.loanAmount);
  const annualRate = pct(input.interestRate);
  const amortizationYears = num(input.amortizationYears);
  if (loan <= 0) return 0;
  if (annualRate <= 0 || amortizationYears <= 0) return loan;

  const monthlyRate = annualRate / 12;
  const totalMonths = Math.max(1, Math.round(amortizationYears * 12));
  const paidMonths = Math.min(totalMonths, Math.max(0, Math.round(yearsElapsed * 12)));
  const monthlyPayment = loan * (monthlyRate / (1 - (1 + monthlyRate) ** -totalMonths));
  const balance =
    loan * (1 + monthlyRate) ** paidMonths -
    monthlyPayment * (((1 + monthlyRate) ** paidMonths - 1) / monthlyRate);
  return Math.max(0, balance);
}

function calculateIrr(cashFlows: number[]): number | null {
  if (!cashFlows.some((cashFlow) => cashFlow < 0) || !cashFlows.some((cashFlow) => cashFlow > 0)) {
    return null;
  }

  const npv = (rate: number) =>
    cashFlows.reduce((sum, cashFlow, index) => sum + cashFlow / (1 + rate) ** index, 0);

  let low = -0.95;
  let high = 5;
  let lowValue = npv(low);
  let highValue = npv(high);

  if (lowValue * highValue > 0) return null;

  for (let i = 0; i < 100; i += 1) {
    const mid = (low + high) / 2;
    const midValue = npv(mid);
    if (Math.abs(midValue) < 0.01) return mid * 100;
    if (lowValue * midValue <= 0) {
      high = mid;
      highValue = midValue;
    } else {
      low = mid;
      lowValue = midValue;
    }
  }

  void highValue;
  return ((low + high) / 2) * 100;
}

function buildCashFlow(input: DealAnalysisInput): DealCashFlowYear[] {
  const holdYears = Math.max(1, Math.round(num(input.holdYears, DEFAULT_HOLD_YEARS)));
  const annualRent = num(input.expectedRent);
  const occupancy = clamp(num(input.expectedOccupancy, 1), 0, 1);
  const baseExpenses = num(input.operatingExpenses);
  const capexReserve = num(input.capexReserve);
  const rentGrowth = pct(input.rentGrowthRate);
  const expenseGrowth = pct(input.expenseGrowthRate);
  const debtService = annualDebtPayment(input);
  const taxRate = pct(input.incomeTaxRate);
  const exitCapRate = pct(input.exitCapRate);

  const rows: DealCashFlowYear[] = [];
  for (let year = 1; year <= holdYears; year += 1) {
    const revenue = annualRent * (1 + rentGrowth) ** (year - 1) * occupancy;
    const expenses = baseExpenses * (1 + expenseGrowth) ** (year - 1);
    const noi = revenue - expenses - capexReserve;
    const taxableIncome = Math.max(noi - debtService, 0);
    const tax = taxableIncome * taxRate;
    const cashFlowAfterTax = noi - debtService - tax;
    const isExitYear = year === holdYears;
    const terminalValue = isExitYear
      ? num(input.terminalValue) || (exitCapRate > 0 ? Math.max(noi, 0) / exitCapRate : num(input.purchasePrice))
      : 0;
    const netSaleProceeds = isExitYear
      ? Math.max(terminalValue - num(input.saleCosts) - remainingLoanBalance(input, holdYears), 0)
      : 0;

    rows.push({
      year,
      revenue: round(revenue) ?? 0,
      expenses: round(expenses) ?? 0,
      capexReserve: round(capexReserve) ?? 0,
      noi: round(noi) ?? 0,
      debtService: round(debtService) ?? 0,
      tax: round(tax) ?? 0,
      cashFlowAfterTax: round(cashFlowAfterTax) ?? 0,
      terminalValue: round(terminalValue) ?? 0,
      netSaleProceeds: round(netSaleProceeds) ?? 0,
      totalCashFlow: round(cashFlowAfterTax + netSaleProceeds) ?? 0,
    });
  }
  return rows;
}

function scenarioInput(input: DealAnalysisInput, name: DealScenarioMetrics['name']): DealAnalysisInput {
  if (name === 'base') return input;
  const occupancy = clamp(num(input.expectedOccupancy, 1) + (name === 'upside' ? 0.05 : -0.1), 0, 1);
  const rentFactor = name === 'upside' ? 1.05 : 0.95;
  const expenseFactor = name === 'upside' ? 0.95 : 1.1;
  const exitCapDelta = name === 'upside' ? -0.25 : 0.5;
  return {
    ...input,
    expectedOccupancy: occupancy,
    expectedRent: num(input.expectedRent) * rentFactor,
    operatingExpenses: num(input.operatingExpenses) * expenseFactor,
    exitCapRate: input.exitCapRate == null ? input.exitCapRate : num(input.exitCapRate) + exitCapDelta,
  };
}

function decisionScore(input: DealAnalysisInput, base: Omit<NumericDealMetrics, 'score' | 'decision' | 'warnings' | 'cashFlow' | 'scenarios'>): number {
  let score = 50;
  score += clamp((base.capRate - 5) * 4, -20, 20);
  score += clamp((base.cashOnCashAfterDebt - 6) * 3, -18, 18);
  score += base.dscr == null ? 0 : clamp((base.dscr - 1.2) * 20, -20, 20);
  score += clamp((70 - base.ltv) * 0.4, -12, 12);
  score += base.irr == null ? 0 : clamp((base.irr - 8) * 1.5, -12, 12);
  if (num(input.purchasePrice) <= 0 || num(input.equityAmount) <= 0) score -= 40;
  return Math.round(clamp(score, 0, 100));
}

function buildWarnings(input: DealAnalysisInput, metrics: Pick<NumericDealMetrics, 'ltv' | 'dscr' | 'cashOnCashAfterDebt' | 'capRate' | 'fxChangePct'>): string[] {
  const warnings: string[] = [];
  if (num(input.purchasePrice) <= 0) warnings.push('Purchase price must be greater than zero.');
  if (num(input.equityAmount) <= 0) warnings.push('Equity must be greater than zero.');
  if (metrics.ltv > 75) warnings.push('High leverage: LTV is above 75%.');
  if (metrics.dscr != null && metrics.dscr < 1.2) warnings.push('Debt coverage is thin: DSCR is below 1.20x.');
  if (metrics.cashOnCashAfterDebt < 0) warnings.push('Projected annual cash flow after debt is negative.');
  if (metrics.capRate < 3 && num(input.expectedRent) > 0) warnings.push('Cap rate is low relative to asset price.');
  if (metrics.fxChangePct != null && metrics.fxChangePct < -5) warnings.push('Current FX rate is materially below purchase FX rate.');
  return warnings;
}

export function computeAdvancedDealMetrics(input: DealAnalysisInput): NumericDealMetrics {
  const purchasePrice = num(input.purchasePrice);
  const equityAmount = num(input.equityAmount);
  const loanAmount = num(input.loanAmount);
  const occupancy = clamp(num(input.expectedOccupancy, 1), 0, 1);
  const grossPotentialIncome = num(input.expectedRent);
  const effectiveGrossIncome = grossPotentialIncome * occupancy;
  const operatingExpenses = num(input.operatingExpenses);
  const capexReserve = num(input.capexReserve);
  const noi = effectiveGrossIncome - operatingExpenses - capexReserve;
  const totalCashInvested = equityAmount + num(input.acquisitionCosts);
  const annualDebtServiceValue = annualDebtPayment(input);
  const cashFlowBeforeTax = noi - annualDebtServiceValue;
  const taxEstimate = Math.max(cashFlowBeforeTax, 0) * pct(input.incomeTaxRate);
  const cashFlowAfterTax = cashFlowBeforeTax - taxEstimate;
  const capRate = purchasePrice > 0 ? (noi / purchasePrice) * 100 : 0;
  const cashOnCash = totalCashInvested > 0 ? (noi / totalCashInvested) * 100 : 0;
  const cashOnCashAfterDebt = totalCashInvested > 0 ? (cashFlowAfterTax / totalCashInvested) * 100 : 0;
  const ltv = purchasePrice > 0 ? (loanAmount / purchasePrice) * 100 : 0;
  const debtYield = loanAmount > 0 ? (noi / loanAmount) * 100 : null;
  const dscr = annualDebtServiceValue > 0 ? noi / annualDebtServiceValue : null;
  const cashFlow = buildCashFlow(input);
  const irr = calculateIrr([-totalCashInvested, ...cashFlow.map((row) => row.totalCashFlow)]);
  const exitRow = cashFlow[cashFlow.length - 1];
  const purchaseRate = num(input.purchaseExchangeRate);
  const currentRate = num(input.currentExchangeRate);
  const fxChangePct = purchaseRate > 0 && currentRate > 0 ? ((currentRate - purchaseRate) / purchaseRate) * 100 : null;
  const fxImpactOnPurchaseBasis =
    purchaseRate > 0 && currentRate > 0 ? purchasePrice * (currentRate - purchaseRate) : null;

  const preliminary = {
    grossPotentialIncome,
    effectiveGrossIncome,
    operatingExpenses,
    capexReserve,
    noi,
    capRate,
    totalCashInvested,
    annualDebtService: annualDebtServiceValue,
    cashFlowBeforeTax,
    taxEstimate,
    cashFlowAfterTax,
    cashOnCash,
    cashOnCashAfterDebt,
    ltv,
    debtYield,
    dscr,
    irr,
    terminalValue: exitRow?.terminalValue ?? 0,
    netSaleProceeds: exitRow?.netSaleProceeds ?? 0,
    fxChangePct,
    fxImpactOnPurchaseBasis,
  };
  const score = decisionScore(input, preliminary);
  const decision: DealDecision = score >= 70 ? 'BUY' : score >= 45 ? 'CHECK' : 'AVOID';
  const scenarioNames: DealScenarioMetrics['name'][] = ['downside', 'base', 'upside'];

  return {
    ...Object.fromEntries(
      Object.entries(preliminary).map(([key, value]) => [key, round(value as number | null)]),
    ) as Omit<NumericDealMetrics, 'score' | 'decision' | 'warnings' | 'cashFlow' | 'scenarios'>,
    score,
    decision,
    warnings: buildWarnings(input, {
      ltv,
      dscr,
      cashOnCashAfterDebt,
      capRate,
      fxChangePct,
    }),
    cashFlow,
    scenarios: scenarioNames.map((name) => {
      const metrics = computeAdvancedDealMetricsWithoutScenarios(scenarioInput(input, name));
      return {
        name,
        noi: metrics.noi,
        capRate: metrics.capRate,
        cashOnCashAfterDebt: metrics.cashOnCashAfterDebt,
        dscr: metrics.dscr,
        irr: metrics.irr,
      };
    }),
  };
}

function computeAdvancedDealMetricsWithoutScenarios(input: DealAnalysisInput) {
  const cashFlow = buildCashFlow(input);
  const purchasePrice = num(input.purchasePrice);
  const equityAmount = num(input.equityAmount);
  const loanAmount = num(input.loanAmount);
  const totalCashInvested = equityAmount + num(input.acquisitionCosts);
  const effectiveGrossIncome = num(input.expectedRent) * clamp(num(input.expectedOccupancy, 1), 0, 1);
  const noi = effectiveGrossIncome - num(input.operatingExpenses) - num(input.capexReserve);
  const debtService = annualDebtPayment(input);
  const cashFlowAfterTax = noi - debtService - Math.max(noi - debtService, 0) * pct(input.incomeTaxRate);

  return {
    noi: round(noi) ?? 0,
    capRate: round(purchasePrice > 0 ? (noi / purchasePrice) * 100 : 0) ?? 0,
    cashOnCashAfterDebt: round(totalCashInvested > 0 ? (cashFlowAfterTax / totalCashInvested) * 100 : 0) ?? 0,
    dscr: round(debtService > 0 ? noi / debtService : null),
    irr: round(calculateIrr([-totalCashInvested, ...cashFlow.map((row) => row.totalCashFlow)])),
    ltv: round(purchasePrice > 0 ? (loanAmount / purchasePrice) * 100 : 0) ?? 0,
  };
}
