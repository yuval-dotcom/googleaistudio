import type { NodeUser } from '../services/nodeAuthService';
import type {
  Company,
  CurrencyCode,
  DealReport,
  DealWithMetrics,
  Language,
  Property,
  PropertyDocument,
  Transaction,
  UserRole,
  ViewState,
} from '../types';

export type AuthSource = 'node' | 'demo';
export type DatabaseErrorCode = 'MISSING_TABLES';

export interface AppUser {
  id: string;
  email?: string;
  name?: string | null;
  role?: UserRole;
  isActive?: boolean;
  source: AuthSource;
}

export interface DataServicePort {
  getProperties(): Promise<Property[]>;
  getTransactions(): Promise<Transaction[]>;
  getCompanies?(): Promise<Company[]>;
  saveCompany?(company: Omit<Company, 'id'> | Company): Promise<Company>;
  deleteCompany?(id: string): Promise<void>;
  uploadFile?(file: File, propertyId?: string): Promise<PropertyDocument>;
  deleteStorageFile?(doc: PropertyDocument): Promise<boolean>;
  getSignedUrl?(path: string): Promise<string>;
  addTransaction?(payload: {
    userId?: string;
    propertyId: string;
    amount: number;
    type: Transaction['type'];
    category?: string;
    date?: string;
    notes?: string;
  }): Promise<Transaction>;
  deleteTransaction?(id: string): Promise<void>;
  getAsset?(assetId: string): Promise<Property>;
  addProperty?(property: Omit<Property, 'id'>): Promise<Property>;
  updateProperty?(property: Property): Promise<Property | void>;
  deleteProperty?(propertyId: string): Promise<void>;
  addUnit?(assetId: string, payload: { description: string; sizeSqm?: number; status?: string }): Promise<void>;
  addOwnership?(assetId: string, payload: { entityName: string; percentage: number }): Promise<void>;
  addLoan?(
    assetId: string,
    payload: {
      originalAmount: number;
      currentBalance: number;
      monthlyPayment: number;
      principalPayment: number;
      interestPayment: number;
    },
  ): Promise<void>;
  getDeals?(): Promise<DealWithMetrics[]>;
  createDeal?(payload: {
    name: string;
    assetType: string;
    country?: string;
    city?: string;
    address?: string;
    currency?: string;
    purchasePrice: number;
    equityAmount: number;
    loanAmount?: number;
    interestRate?: number;
    holdYears?: number;
    amortizationYears?: number;
    annualDebtService?: number;
    expectedRent?: number;
    expectedOccupancy?: number;
    operatingExpenses?: number;
    acquisitionCosts?: number;
    saleCosts?: number;
    capexReserve?: number;
    rentGrowthRate?: number;
    expenseGrowthRate?: number;
    exitCapRate?: number;
    terminalValue?: number;
    incomeTaxRate?: number;
    purchaseExchangeRate?: number;
    currentExchangeRate?: number;
    location?: string;
  }): Promise<DealWithMetrics>;
  createDealReport?(
    dealId: string,
    payload: { privacyMode: 'anonymous' | 'full_address'; includeMarketResearch: boolean },
  ): Promise<DealReport>;
}

export interface AppViewModel {
  view: ViewState;
  user: AppUser | null;
  isDemo: boolean;
  loading: boolean;
  dbError: DatabaseErrorCode | null;
  properties: Property[];
  transactions: Transaction[];
  companies: Company[];
  globalCurrency: CurrencyCode;
  lang: Language;
  selectedProperty: Property | null;
  editingProperty: Property | null;
  activeService: DataServicePort;
  showBottomNav: boolean;
  isPropertiesFetching: boolean;
  isTransactionsFetching: boolean;
  setView: (view: ViewState) => void;
  setGlobalCurrency: (currency: CurrencyCode) => void;
  setLang: (language: Language) => void;
  onDemoLogin: () => void;
  onNodeLogin: (nodeUser: NodeUser, token: string) => void;
  onLogout: () => Promise<void>;
  onRefreshData: () => Promise<void>;
  onSelectProperty: (property: Property) => void;
  onAddProperty: () => void;
  onEditSelectedProperty: () => void;
  onPropertyUpdated: (property: Property) => void;
  onPropertyEditorSaved: () => void;
  onPropertyEditorCancelled: () => void;
  onQuickAddCompleted: () => void;
  onQuickAddCancelled: () => void;
}

export const getPropertiesQueryKey = (isDemo: boolean, userId?: string) =>
  ['properties', { isDemo, userId }] as const;

export const getTransactionsQueryKey = (isDemo: boolean, userId?: string) =>
  ['transactions', { isDemo, userId }] as const;

export const toAppUser = (nodeUser: NodeUser, source: AuthSource): AppUser => ({
  id: nodeUser.id,
  email: nodeUser.email,
  name: nodeUser.name,
  role: nodeUser.role,
  isActive: nodeUser.isActive,
  source,
});
