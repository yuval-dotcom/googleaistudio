/**
 * Data service that talks to the Node API (/api/assets, /api/transactions) with the auth token.
 * Maps API responses to the frontend Property / Transaction shapes.
 */

import type { Property, Transaction, Company, DealWithMetrics, DealReport, PropertyType } from '../types';
import { getToken } from './nodeAuthService';

const API = '';

function toAbsoluteUrl(url: string): string {
  if (!url || typeof window === 'undefined') return url;
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) return url;
  return window.location.origin + url;
}

function mapCurrency(value: unknown): 'NIS' | 'USD' | 'EUR' {
  return value === 'NIS' || value === 'USD' || value === 'EUR' ? value : 'NIS';
}

function mapPropertyType(value: unknown): PropertyType {
  const normalized = String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (normalized === 'residential') return 'Residential';
  if (normalized === 'commercial') return 'Commercial';
  if (normalized === 'shop') return 'Shop';
  if (normalized === 'logistics') return 'Logistics';
  if (normalized === 'land') return 'Land';
  if (normalized === 'foreign') return 'Foreign';
  if (normalized === 'pension fund' || normalized === 'pension') return 'Pension Fund';
  return 'Commercial';
}

function getEffectiveCurrentValue(currentValue: unknown, purchasePrice: unknown): number {
  const current = Number(currentValue);
  if (Number.isFinite(current) && current > 0) return current;
  const purchase = Number(purchasePrice);
  return Number.isFinite(purchase) ? purchase : 0;
}

function authHeaders(): HeadersInit {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
  };
}

/** Map API Asset to frontend Property */
function mapAssetToProperty(a: any): Property {
  const loans = a.loans || [];
  const totalLoanBalance = loans.reduce((s: number, l: any) => s + (l.currentBalance ?? 0), 0);
  const totalMonthlyPayment = loans.reduce((s: number, l: any) => s + (l.monthlyPayment ?? 0), 0);
  const ownerships = a.ownerships || [];
  const primaryOwnerName = ownerships[0]?.entityName || '';
  const partners = ownerships.map((o: any, index: number) => ({
    uid: o.id,
    name: o.entityName || '',
    percentage: Math.round((o.percentage ?? 0) * 100),
    hasAccess: index === 0,
  }));
  const units = (a.units || []).map((u: any) => {
    const contract = (u.contracts || [])[0];
    return {
      id: u.id,
      name: u.description || '',
      size: u.sizeSqm,
      lease: contract ? {
        tenantName: contract.tenantName || '',
        monthlyRent: contract.monthlyRent ?? 0,
        expirationDate: contract.endDate || '',
      } : undefined,
    };
  });
  return {
    id: a.id,
    userId: a.userId || '',
    address: a.name || '',
    country: a.country || 'Israel',
    type: mapPropertyType(a.type),
    currency: mapCurrency(a.currency),
    purchasePrice: a.purchasePrice ?? 0,
    purchasePriceNIS: a.purchasePriceNIS ?? undefined,
    purchaseExchangeRate: a.purchaseExchangeRate ?? undefined,
    marketValue: getEffectiveCurrentValue(a.currentValue, a.purchasePrice),
    incomeTaxRate: 0,
    propertyTaxRate: 0,
    holdingCompany: primaryOwnerName || undefined,
    partners: partners.length > 0 ? partners : undefined,
    monthlyMortgage: totalMonthlyPayment || undefined,
    loanBalance: totalLoanBalance || undefined,
    units,
    documents: [],
  };
}

/** Map API Transaction to frontend Transaction */
function mapTx(t: any): Transaction {
  const rawType = String(t.type || '').toUpperCase();
  const mappedType = rawType === 'INCOME' || rawType === 'INCOME ' || rawType === 'Income' ? 'income' : 'expense';
  const description = typeof t.description === 'string' ? t.description.trim() : '';
  return {
    id: t.id,
    userId: '',
    propertyId: t.assetId,
    date: t.date,
    amount: t.amount,
    type: mappedType,
    category: description || (mappedType === 'income' ? 'Income' : 'Expense'),
    notes: description || undefined,
  };
}

export const nodeApiDataService = {
  async getProperties(): Promise<Property[]> {
    const res = await fetch(API + '/api/assets', { headers: authHeaders() });
    if (!res.ok) throw new Error(res.status === 401 ? 'Unauthorized' : await res.text());
    const data = await res.json();
    return (data || []).map(mapAssetToProperty);
  },

  async getTransactions(): Promise<Transaction[]> {
    const res = await fetch(API + '/api/transactions', { headers: authHeaders() });
    if (!res.ok) throw new Error(res.status === 401 ? 'Unauthorized' : await res.text());
    const data = await res.json();
    return (data || []).map(mapTx);
  },

  async getCompanies(): Promise<Company[]> {
    return [];
  },

  async uploadFile(file: File, _propertyId?: string): Promise<{ id: string; name: string; url: string; path: string; type: string; uploadedAt: string }> {
    const form = new FormData();
    form.append('file', file);
    const token = getToken();
    const headers: HeadersInit = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(API + '/api/upload', {
      method: 'POST',
      headers,
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return {
      id: data.id,
      name: data.name,
      url: toAbsoluteUrl(data.url),
      path: data.path || data.url,
      type: data.type || 'pdf',
      uploadedAt: data.uploadedAt,
    };
  },

  async getSignedUrl(path: string): Promise<string> {
    const res = await fetch(API + `/api/upload/sign?path=${encodeURIComponent(path)}`, {
      headers: authHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return toAbsoluteUrl(data.url);
  },

  async deleteStorageFile(doc: { path?: string; url?: string }): Promise<boolean> {
    const uploadPath = doc.path || doc.url || '';
    const res = await fetch(API + `/api/upload?path=${encodeURIComponent(uploadPath)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return true;
  },

  async addTransaction(payload: {
    propertyId: string;
    amount: number;
    type: 'income' | 'expense';
    category?: string;
    date?: string;
    notes?: string;
  }): Promise<Transaction> {
    const description = payload.notes?.trim() || payload.category?.trim() || undefined;
    const res = await fetch(API + '/api/transactions', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        assetId: payload.propertyId,
        amount: payload.amount,
        // Backend normalizes to Prisma enum (INCOME / EXPENSE)
        type: payload.type === 'income' ? 'INCOME' : 'EXPENSE',
        date: payload.date || new Date().toISOString(),
        description,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return mapTx(data);
  },

  async getAsset(assetId: string): Promise<Property> {
    const res = await fetch(API + `/api/assets/${assetId}`, { headers: authHeaders() });
    if (!res.ok) throw new Error(res.status === 401 ? 'Unauthorized' : await res.text());
    const data = await res.json();
    return mapAssetToProperty(data);
  },

  async addUnit(assetId: string, payload: { description: string; sizeSqm?: number; status?: string }): Promise<void> {
    const res = await fetch(API + `/api/assets/${assetId}/units`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
  },

  async addOwnership(assetId: string, payload: { entityName: string; percentage: number }): Promise<void> {
    const pct = payload.percentage > 1 ? payload.percentage / 100 : payload.percentage;
    const res = await fetch(API + `/api/assets/${assetId}/ownerships`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ entityName: payload.entityName, percentage: pct }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
  },

  async addLoan(assetId: string, payload: {
    originalAmount: number;
    currentBalance: number;
    monthlyPayment: number;
    principalPayment: number;
    interestPayment: number;
  }): Promise<void> {
    const res = await fetch(API + `/api/assets/${assetId}/loans`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
  },

  async updateProperty(property: Property): Promise<void> {
    const res = await fetch(API + `/api/assets/${property.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({
        name: property.address,
        type: property.type,
        country: property.country,
        currency: property.currency,
        purchasePrice: property.purchasePrice,
        purchasePriceNIS: property.purchasePriceNIS,
        purchaseExchangeRate: property.purchaseExchangeRate,
        currentValue: getEffectiveCurrentValue(property.marketValue, property.purchasePrice),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
  },

  async addProperty(property: Omit<Property, 'id'>): Promise<Property> {
    const res = await fetch(API + '/api/assets', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        name: property.address,
        type: property.type,
        country: property.country,
        currency: property.currency,
        purchasePrice: property.purchasePrice,
        purchasePriceNIS: property.purchasePriceNIS,
        purchaseExchangeRate: property.purchaseExchangeRate,
        currentValue: getEffectiveCurrentValue(property.marketValue, property.purchasePrice),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return mapAssetToProperty(data);
  },

  async deleteProperty(propertyId: string): Promise<void> {
    const res = await fetch(API + `/api/assets/${propertyId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || res.statusText);
    }
  },

  async getDeals(): Promise<DealWithMetrics[]> {
    const res = await fetch(API + '/api/deals', { headers: authHeaders() });
    if (!res.ok) throw new Error(res.status === 401 ? 'Unauthorized' : await res.text());
    const data = await res.json();
    return data || [];
  },

  async createDeal(payload: {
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
  }): Promise<DealWithMetrics> {
    const res = await fetch(API + '/api/deals', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return data;
  },

  async createDealReport(
    dealId: string,
    payload: { privacyMode: 'anonymous' | 'full_address'; includeMarketResearch: boolean },
  ): Promise<DealReport> {
    const res = await fetch(API + `/api/deals/${encodeURIComponent(dealId)}/report`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return data;
  },
};
