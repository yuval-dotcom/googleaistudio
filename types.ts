
export type CurrencyCode = 'NIS' | 'USD' | 'EUR';
export type Language = 'en' | 'he';
export type UserRole = 'ADMIN' | 'PARTNER';

export type PropertyType = 'Residential' | 'Commercial' | 'Logistics' | 'Shop' | 'Land' | 'Foreign' | 'Pension Fund';

export interface Company {
  id: string;
  name: string;
  userOwnership: number; // Percentage the user owns of this company (0-100)
}

export interface Partner {
  uid: string;
  name: string;
  percentage: number; // 0-100
  hasAccess: boolean;
}

export interface Lease {
  expirationDate: string; // ISO
  tenantName: string;
  monthlyRent: number;
}

export interface PropertyUnit {
  id: string;
  name: string; // e.g., "Unit A", "Floor 1"
  size?: number; // sq meters
  lease?: Lease;
}

export interface MortgageMix {
  fixedPercent: number;
  variablePercent: number;
  primePercent: number;
}

export interface PropertyDocument {
  id: string;
  name: string;
  url: string;
  path?: string; 
  type: 'image' | 'pdf' | 'other';
  uploadedAt: string;
}

export interface Property {
  id: string;
  userId: string;
  address: string;
  country: string;
  type: PropertyType;
  currency: CurrencyCode;
  purchasePrice: number;
  purchasePriceNIS?: number;
  purchaseExchangeRate?: number; // NIS per one local currency unit at purchase date
  marketValue: number;
  incomeTaxRate: number;
  propertyTaxRate: number;
  
  // Ownership Entity
  holdingCompany?: string; // Links to Company Name or ID

  // Mortgage Details
  monthlyMortgage?: number;
  mortgageInterestRate?: number;
  loanBalance?: number;
  bankName?: string;
  mortgageMix?: MortgageMix;

  // Partnership & Legal
  partners?: Partner[];
  lease?: Lease; // Main lease (for non-split properties)
  units?: PropertyUnit[]; // For split commercial properties
  documents?: PropertyDocument[];

  capitalGainsRule?: string; 
}

export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  userId: string;
  propertyId: string;
  date: string;
  amount: number;
  type: TransactionType;
  category: string;
  receiptUrl?: string;
  notes?: string;
}

export interface DealWithMetrics {
  deal: {
    id: string;
    userId?: string | null;
    name: string;
    location?: string | null;
    country?: string | null;
    city?: string | null;
    address?: string | null;
    currency?: string | null;
    assetType: string;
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
  };
  metrics: {
    noi: number;
    capRate: number;
    cashOnCash: number;
    cashOnCashAfterDebt?: number;
    ltv?: number;
    dscr?: number | null;
    irr?: number | null;
    score?: number;
    decision?: string;
  };
}

export interface DealReport {
  id: string;
  dealId: string;
  privacyMode: 'anonymous' | 'full_address';
  includeMarketResearch: boolean;
  numericMetrics: {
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
    decision: 'BUY' | 'CHECK' | 'AVOID';
    warnings: string[];
    cashFlow: Array<{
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
    }>;
    scenarios: Array<{
      name: 'downside' | 'base' | 'upside';
      noi: number;
      capRate: number;
      cashOnCashAfterDebt: number;
      dscr: number | null;
      irr: number | null;
    }>;
  };
  portfolioComparison: {
    matchingAssets: number;
    averageCapRate: number | null;
    averageCashOnCash: number | null;
    averageLtv: number | null;
    capRateDelta: number | null;
    cashOnCashDelta: number | null;
    notes: string[];
  };
  marketResearch: {
    status: 'verified' | 'unverified' | 'unavailable' | 'skipped';
    text: string;
    sources: Array<{ title: string; uri: string }>;
    queries: string[];
    privacyMode: 'anonymous' | 'full_address';
    checkedAt: string;
    warning?: string;
  };
  sources: Array<{ title: string; uri: string }>;
  usageQuota?: {
    allowed: boolean;
    usageKind: string;
    limit: number | null;
    used: number;
    remaining: number | null;
    resetAt: string;
    windows: Array<{
      periodType: 'day' | 'month';
      limit: number | null;
      used: number;
      remaining: number | null;
      resetAt: string;
    }>;
  };
  createdAt: string;
}

export enum ViewState {
  LOGIN = 'login',
  HOME = 'home',
  PORTFOLIO = 'portfolio',
  QUICK_ADD = 'quick_add',
  TAX_REPORT = 'tax_report',
  TEST_RUNNER = 'test_runner',
  CHAT = 'chat', 
  PROPERTY_DETAIL = 'property_detail',
  PROPERTY_EDIT = 'property_edit',
  SETTINGS = 'settings',
  DEALS = 'deals'
}
