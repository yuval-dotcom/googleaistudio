
import React, { useMemo, useState } from 'react';
import { Company, Property, Transaction, CurrencyCode, ViewState, Language, Partner } from '../types';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { ArrowUpRight, Activity, Globe, Settings, Sparkles, Loader2, RefreshCw, Calendar, Building2, Wallet, SlidersHorizontal } from 'lucide-react';
import { currencyService } from '../services/currencyService';
import { t } from '../services/translationService';
import { generate as aiGenerate } from '../services/aiApiService';
import { notificationService } from '../services/notificationService';
import { getAiConsent, setAiConsent } from '../services/aiConsent';
import { AiPrivacyGate } from '../components/AiPrivacyGate';
import { normalizeCountry } from '../services/countryUtils';

interface DashboardProps {
  properties: Property[];
  transactions: Transaction[];
  companies: Company[];
  globalCurrency: CurrencyCode;
  setGlobalCurrency: (c: CurrencyCode) => void;
  lang: Language;
  setLang: (l: Language) => void;
  setView: (v: ViewState) => void;
}

type DashboardScopeType = 'mine' | 'company' | 'all' | 'partner';

interface DashboardScopeOption {
  key: string;
  label: string;
  type: DashboardScopeType;
  company?: Company;
  partner?: Partner;
}

interface CountryValueRow {
  name: string;
  currency: CurrencyCode;
  value: number;
  purchaseValue: number;
  valueNis: number;
  assetCount: number;
}

interface FxImpactRow {
  country: string;
  currency: CurrencyCode;
  assetCount: number;
  purchaseRate: number;
  currentRate: number;
  changePct: number;
  impactNis: number;
}

function getCompanyKey(value: string): string {
  return value.trim().toLowerCase();
}

function getPropertyCompanyName(property: Property): string {
  return property.holdingCompany?.trim() || '';
}

function getPropertyDisplayValue(property: Property): number {
  return property.marketValue > 0 ? property.marketValue : property.purchasePrice;
}

function getCountryCurrency(country: string, fallback: CurrencyCode): CurrencyCode {
  const normalized = normalizeCountry(country);
  if (normalized === 'Israel') return 'NIS';
  if (normalized === 'USA') return 'USD';
  if (normalized === 'Germany') return 'EUR';
  return fallback;
}

function formatPercent(value: number): string {
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
}

function getPartnerKey(partner: Partner): string {
  const nameKey = partner.name?.trim().toLowerCase();
  return nameKey || partner.uid;
}

function getPartnerLabel(partner: Partner): string {
  return partner.name || partner.uid || 'Unnamed partner';
}

function isPlaceholderPartner(partner: Partner): boolean {
  const name = partner.name?.trim();
  return name === 'שותפים אחרים' || name?.toLowerCase() === 'other partners';
}

function isCompanyPartner(partner: Partner, company: Company): boolean {
  return partner.uid === company.id || partner.name === company.name;
}

function getAllPartners(properties: Property[]): Partner[] {
  const map = new Map<string, Partner>();
  properties.forEach((property) => {
    property.partners?.forEach((partner) => {
      if (isPlaceholderPartner(partner)) return;
      const key = getPartnerKey(partner);
      if (!map.has(key)) map.set(key, partner);
    });
  });
  return Array.from(map.values()).sort((a, b) => getPartnerLabel(a).localeCompare(getPartnerLabel(b)));
}

function getCompanyScopeOptions(properties: Property[], companies: Company[]): DashboardScopeOption[] {
  const seen = new Set<string>();
  const options: DashboardScopeOption[] = [];

  companies
    .filter((company) => company.userOwnership > 0)
    .forEach((company) => {
      const key = getCompanyKey(company.name || company.id);
      if (!key || seen.has(key)) return;
      seen.add(key);
      options.push({
        key: `company:${company.id}`,
        label: company.name,
        type: 'company',
        company,
      });
    });

  properties.forEach((property) => {
    const companyName = getPropertyCompanyName(property);
    const key = getCompanyKey(companyName);
    if (!key || seen.has(key)) return;
    seen.add(key);
    options.push({
      key: `company:inferred:${key}`,
      label: companyName,
      type: 'company',
      company: {
        id: companyName,
        name: companyName,
        userOwnership: 100,
      },
    });
  });

  return options.sort((a, b) => a.label.localeCompare(b.label));
}

function formatScopeOptionLabel(option: DashboardScopeOption, lang: Language): string {
  if (option.type === 'company') {
    return `${lang === 'he' ? 'חברה' : 'Company'}: ${option.label}`;
  }
  if (option.type === 'partner') {
    return `${lang === 'he' ? 'שותף' : 'Partner'}: ${option.label}`;
  }
  return option.label;
}

function getScopeShare(property: Property, option: DashboardScopeOption): number {
  if (option.type === 'all') return 100;
  if (option.type === 'company') {
    if (!option.company) return 0;
    const propertyCompanyName = getPropertyCompanyName(property);
    const companyMatches =
      property.holdingCompany === option.company.id ||
      property.holdingCompany === option.company.name ||
      getCompanyKey(propertyCompanyName) === getCompanyKey(option.company.name);
    const hasCompanyOwnership = property.partners?.some((partner) => isCompanyPartner(partner, option.company!));
    return companyMatches || hasCompanyOwnership ? 100 : 0;
  }
  if (option.type === 'partner') {
    const partnerKey = option.partner ? getPartnerKey(option.partner) : '';
    return property.partners?.find((partner) => getPartnerKey(partner) === partnerKey)?.percentage ?? 0;
  }

  return property.partners?.find((partner) => partner.hasAccess)?.percentage ?? 100;
}

export const Dashboard: React.FC<DashboardProps> = ({ properties, transactions, companies, globalCurrency, setGlobalCurrency, lang, setLang, setView }) => {
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showAiGate, setShowAiGate] = useState(false);
  const [performanceCountry, setPerformanceCountry] = useState<string>('All');
  const [scopeKey, setScopeKey] = useState('mine');

  const partnerOptions = useMemo(() => getAllPartners(properties), [properties]);

  const scopeOptions = useMemo<DashboardScopeOption[]>(() => {
    const options: DashboardScopeOption[] = [{ key: 'mine', label: 'My portfolio', type: 'mine' }];
    options.push(...getCompanyScopeOptions(properties, companies));
    options.push({ key: 'all', label: 'All partners', type: 'all' });
    partnerOptions.forEach((partner) => {
      options.push({
        key: `partner:${getPartnerKey(partner)}`,
        label: getPartnerLabel(partner),
        type: 'partner',
        partner,
      });
    });
    return options;
  }, [companies, partnerOptions, properties]);

  const selectedScope = useMemo(() => {
    return scopeOptions.find((option) => option.key === scopeKey) ?? scopeOptions[0];
  }, [scopeKey, scopeOptions]);

  const scopedProperties = useMemo(() => {
    return properties.filter((property) => getScopeShare(property, selectedScope) > 0);
  }, [properties, selectedScope]);

  const scopedPropertyIds = useMemo(() => new Set(scopedProperties.map((property) => property.id)), [scopedProperties]);

  const scopedTransactions = useMemo(
    () => transactions.filter((transaction) => scopedPropertyIds.has(transaction.propertyId)),
    [transactions, scopedPropertyIds],
  );

  const expiringLeases = useMemo(() => notificationService.getExpiringLeases(scopedProperties), [scopedProperties]);

  const equityByCountry = useMemo(() => {
    const map: Record<string, { currency: CurrencyCode; value: number }> = {};
    scopedProperties.forEach((p) => {
      const countryKey = normalizeCountry(p.country);
      const targetCurrency = getCountryCurrency(countryKey, p.currency);
      const marketValueLocal = currencyService.convert(getPropertyDisplayValue(p), p.currency, targetCurrency);
      const loanBalanceLocal = currencyService.convert(p.loanBalance || 0, p.currency, targetCurrency);
      const propEquity = marketValueLocal - loanBalanceLocal;
      const scopePercentage = getScopeShare(p, selectedScope);
      const myEquity = propEquity * (scopePercentage / 100);
      if (!map[countryKey]) {
        map[countryKey] = { currency: targetCurrency, value: 0 };
      }
      map[countryKey].value += myEquity;
    });
    return Object.entries(map)
      .map(([country, data]) => ({ country, currency: data.currency, value: data.value }))
      .sort((a, b) => b.value - a.value);
  }, [scopedProperties, selectedScope]);

  const monthlyCashFlowByCountry = useMemo(() => {
    const last30Days = new Date();
    last30Days.setDate(last30Days.getDate() - 30);
    const recent = scopedTransactions.filter(t => new Date(t.date) >= last30Days);
    const map: Record<string, { currency: CurrencyCode; value: number }> = {};
    recent.forEach((t) => {
      const prop = scopedProperties.find(p => p.id === t.propertyId);
      if (!prop) return;
      const countryKey = normalizeCountry(prop.country);
      const targetCurrency = getCountryCurrency(countryKey, prop.currency);
      const scopePercentage = getScopeShare(prop, selectedScope);
      const convertedAmount = currencyService.convert(t.amount * (scopePercentage / 100), prop.currency, targetCurrency);
      if (!map[countryKey]) {
        map[countryKey] = { currency: targetCurrency, value: 0 };
      }
      map[countryKey].value += t.type === 'income' ? convertedAmount : -convertedAmount;
    });
    return Object.entries(map)
      .map(([country, data]) => ({ country, currency: data.currency, value: data.value }))
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  }, [scopedTransactions, scopedProperties, selectedScope]);

  const countryData = useMemo<CountryValueRow[]>(() => {
    const map: Record<string, { currency: CurrencyCode; value: number; purchaseValue: number; valueNis: number; assetCount: number }> = {};
    scopedProperties.forEach(p => {
      const countryKey = normalizeCountry(p.country);
      const targetCurrency = getCountryCurrency(countryKey, p.currency);
      const scopePercentage = getScopeShare(p, selectedScope);
      const scopedCurrentValue = getPropertyDisplayValue(p) * (scopePercentage / 100);
      const scopedPurchaseValue = p.purchasePrice * (scopePercentage / 100);
      const val = currencyService.convert(scopedCurrentValue, p.currency, targetCurrency);
      const purchaseValue = currencyService.convert(scopedPurchaseValue, p.currency, targetCurrency);
      const valueNis = currencyService.convert(scopedCurrentValue, p.currency, 'NIS');
      if (!map[countryKey]) {
        map[countryKey] = { currency: targetCurrency, value: 0, purchaseValue: 0, valueNis: 0, assetCount: 0 };
      }
      map[countryKey].value += val;
      map[countryKey].purchaseValue += purchaseValue;
      map[countryKey].valueNis += valueNis;
      map[countryKey].assetCount += 1;
    });
    return Object.entries(map)
      .map(([country, data]) => ({ name: country, currency: data.currency, value: data.value, purchaseValue: data.purchaseValue, valueNis: data.valueNis, assetCount: data.assetCount }))
      .sort((a, b) => b.valueNis - a.valueNis);
  }, [scopedProperties, selectedScope]);

  const allCountries = useMemo(() => {
    return Array.from(new Set(scopedProperties.map((p) => normalizeCountry(p.country)).filter(Boolean))).sort();
  }, [scopedProperties]);

  const fxImpactByCountry = useMemo<FxImpactRow[]>(() => {
    const rates = currencyService.getRates();
    const map: Record<string, {
      country: string;
      currency: CurrencyCode;
      assetCount: number;
      purchaseNis: number;
      currentNis: number;
      weightedPurchaseRate: number;
      localPurchaseValue: number;
    }> = {};

    scopedProperties.forEach((property) => {
      if (property.currency === 'NIS' || property.purchasePrice <= 0) return;
      const purchaseRate = property.purchaseExchangeRate;
      if (!purchaseRate || purchaseRate <= 0) return;
      const currentRate = rates[property.currency];
      if (!currentRate || currentRate <= 0) return;

      const scopePercentage = getScopeShare(property, selectedScope);
      const scopedPurchaseValue = property.purchasePrice * (scopePercentage / 100);
      if (scopedPurchaseValue <= 0) return;

      const country = normalizeCountry(property.country);
      const key = `${country}:${property.currency}`;
      if (!map[key]) {
        map[key] = {
          country,
          currency: property.currency,
          assetCount: 0,
          purchaseNis: 0,
          currentNis: 0,
          weightedPurchaseRate: 0,
          localPurchaseValue: 0,
        };
      }

      map[key].assetCount += 1;
      map[key].purchaseNis += scopedPurchaseValue * purchaseRate;
      map[key].currentNis += scopedPurchaseValue * currentRate;
      map[key].weightedPurchaseRate += purchaseRate * scopedPurchaseValue;
      map[key].localPurchaseValue += scopedPurchaseValue;
    });

    return Object.values(map)
      .map((row) => {
        const impactNis = row.currentNis - row.purchaseNis;
        return {
          country: row.country,
          currency: row.currency,
          assetCount: row.assetCount,
          purchaseRate: row.localPurchaseValue > 0 ? row.weightedPurchaseRate / row.localPurchaseValue : 0,
          currentRate: rates[row.currency],
          changePct: row.purchaseNis > 0 ? (impactNis / row.purchaseNis) * 100 : 0,
          impactNis,
        };
      })
      .sort((a, b) => Math.abs(b.impactNis) - Math.abs(a.impactNis));
  }, [scopedProperties, selectedScope]);

  const performanceCurrency: CurrencyCode = useMemo(() => {
    if (performanceCountry !== 'All') {
      const sample = scopedProperties.find((p) => normalizeCountry(p.country) === performanceCountry);
      if (sample) return getCountryCurrency(sample.country, sample.currency);
    }
    return globalCurrency;
  }, [performanceCountry, scopedProperties, globalCurrency]);

  const performanceData = useMemo(() => {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        name: d.toLocaleString(lang === 'he' ? 'he-IL' : 'en-US', { month: 'short' }),
        month: d.getMonth(),
        year: d.getFullYear(),
        income: 0,
        expense: 0
      });
    }

    scopedTransactions.forEach(t => {
      const txDate = new Date(t.date);
      const mIdx = months.findIndex(m => m.month === txDate.getMonth() && m.year === txDate.getFullYear());
      if (mIdx !== -1) {
        const prop = scopedProperties.find(p => p.id === t.propertyId);
        if (!prop) return;
        if (performanceCountry !== 'All' && normalizeCountry(prop.country) !== performanceCountry) return;
        const targetCurrency =
          performanceCountry === 'All'
            ? performanceCurrency
            : getCountryCurrency(prop.country, prop.currency);
        const scopePercentage = getScopeShare(prop, selectedScope);
        const convertedAmount = currencyService.convert(t.amount * (scopePercentage / 100), prop.currency, targetCurrency);
        if (t.type === 'income') {
          months[mIdx].income += convertedAmount;
        } else {
          months[mIdx].expense += convertedAmount;
        }
      }
    });

    return months;
  }, [scopedTransactions, scopedProperties, selectedScope, performanceCountry, lang, performanceCurrency]);

  const totalMyEquity = useMemo(() => {
    return equityByCountry.reduce(
      (sum, row) => sum + currencyService.convert(row.value, row.currency, globalCurrency),
      0
    );
  }, [equityByCountry, globalCurrency]);

  const totalScopedAssetValue = useMemo(() => {
    return scopedProperties.reduce((sum, property) => {
      const scopePercentage = getScopeShare(property, selectedScope);
      const scopedValue = getPropertyDisplayValue(property) * (scopePercentage / 100);
      return sum + currencyService.convert(scopedValue, property.currency, globalCurrency);
    }, 0);
  }, [scopedProperties, selectedScope, globalCurrency]);

  const totalScopedDebt = useMemo(() => {
    return scopedProperties.reduce((sum, property) => {
      const scopePercentage = getScopeShare(property, selectedScope);
      const scopedDebt = (property.loanBalance || 0) * (scopePercentage / 100);
      return sum + currencyService.convert(scopedDebt, property.currency, globalCurrency);
    }, 0);
  }, [scopedProperties, selectedScope, globalCurrency]);

  const monthlyCashFlow = useMemo(() => {
    return monthlyCashFlowByCountry.reduce(
      (sum, row) => sum + currencyService.convert(row.value, row.currency, globalCurrency),
      0
    );
  }, [monthlyCashFlowByCountry, globalCurrency]);
  const countryCount = countryData.length;
  const nextLease = expiringLeases[0];
  const countryCurrencyTitle = lang === 'he' ? 'מדינות ומטבע השקעה' : 'Country Currency';
  const countryCurrencySubtitle = lang === 'he' ? 'שווי נוכחי במטבע המקומי' : 'Current value in local currency';
  const nisByCountryTitle = lang === 'he' ? 'שווי כיום בשקלים לפי מדינת השקעה' : 'Current Value in NIS by Country';
  const nisByCountrySubtitle = lang === 'he'
    ? 'לפי שערי המטבע שהגדרת בהגדרות'
    : 'Based on the exchange rates configured in settings';
  const fxImpactTitle = lang === 'he' ? 'השפעת שערי מטבע' : 'FX Movement by Purchase Rate';
  const fxImpactSubtitle = lang === 'he'
    ? 'השוואה בין שער הרכישה לשער הנוכחי על בסיס מחיר הקנייה'
    : 'Purchase exchange rate compared with the current rate, based on purchase price';

  const handleGenerateInsight = async () => {
    if (scopedProperties.length === 0 || isAnalyzing) return;
    if (!getAiConsent()) {
      setShowAiGate(true);
      return;
    }
    doGenerateInsight();
  };

  const doGenerateInsight = async () => {
    if (scopedProperties.length === 0 || isAnalyzing) return;
    setIsAnalyzing(true);
    try {
      const prompt = `Quick tactical summary (max 2 sentences) of this RE portfolio view (${selectedScope.label}): ${scopedProperties.length} properties, ${currencyService.format(totalMyEquity, globalCurrency)} equity, ${currencyService.format(monthlyCashFlow, globalCurrency)} monthly cashflow. Focus on health and next steps. Language: ${lang === 'he' ? 'Hebrew' : 'English'}.`;
      const result = await aiGenerate({ prompt, lang });
      setAiInsight(result.text || null);
    } catch (e) {
      console.error(e);
      setAiInsight(lang === 'he' ? 'שגיאה בניתוח הנתונים.' : 'Error analyzing data.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const COLORS = ['#1f2a44', '#b99150', '#68745d', '#9b5744', '#7b8c99'];

  return (
    <div className="min-h-full animate-fade-in estate-surface pb-32 md:pb-28">
      {showAiGate && (
        <AiPrivacyGate
          lang={lang}
          onAccept={() => {
            setAiConsent();
            setShowAiGate(false);
            doGenerateInsight();
          }}
          onCancel={() => setShowAiGate(false)}
        />
      )}
      <section className="mx-auto max-w-6xl px-4 pt-5 pb-6 text-estate-ink md:px-8 lg:pt-8">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[9px] font-black uppercase text-brand-600">SPY Real Estate Manager</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-estate-ink">{t('dashboard', lang)}</h1>
            <p className="text-[11px] font-bold text-estate-muted">{selectedScope.label}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === 'en' ? 'he' : 'en')}
              className="h-10 w-10 rounded-full border border-[#ded6c8] bg-estate-panel text-sm shadow-sm"
              aria-label="Language"
            >
              {lang === 'en' ? '🇮🇱' : '🇺🇸'}
            </button>
            <button
              onClick={() => setView(ViewState.SETTINGS)}
              className="h-10 w-10 rounded-full border border-[#ded6c8] bg-estate-panel text-estate-navy shadow-sm"
              aria-label="Settings"
            >
              <Settings size={18} className="mx-auto" />
            </button>
          </div>
        </header>

        <div className="mt-5 overflow-hidden rounded-lg border border-[#d8ccba] bg-estate-panel shadow-[0_24px_58px_rgba(23,32,51,0.12)]">
          <div className="h-1 bg-gradient-to-r from-estate-navy via-brand-500 to-estate-sage" />
          <div className="border-b border-[#e6ddcf] px-5 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[9px] font-black uppercase text-brand-600">
                  Portfolio Value
                </p>
                <p className="mt-1 truncate text-xs font-bold text-estate-muted">{selectedScope.label}</p>
              </div>
              <select
                value={globalCurrency}
                onChange={(e) => setGlobalCurrency(e.target.value as CurrencyCode)}
                className="h-10 rounded-full border border-[#d8ccba] bg-[#f9f4ea] px-3 text-[10px] font-black uppercase text-estate-ink outline-none"
                aria-label="Global currency"
              >
                <option value="NIS">₪ NIS</option>
                <option value="USD">$ USD</option>
                <option value="EUR">€ EUR</option>
              </select>
            </div>
            <div className="mt-4 text-4xl font-black text-estate-ink font-tabular md:text-5xl">
              {currencyService.format(totalScopedAssetValue, globalCurrency)}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[10px] font-bold uppercase text-estate-muted">
                Net equity {currencyService.format(totalMyEquity, globalCurrency)}
              </p>
              <p className="text-[10px] font-bold uppercase text-estate-muted">
                Debt {currencyService.format(totalScopedDebt, globalCurrency)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[#e6ddcf] bg-[#fbf8f1]">
            <div className="px-4 py-4">
              <Building2 size={17} className="mb-2 text-estate-navy" />
              <p className="text-[9px] font-black uppercase text-estate-muted">{t('properties', lang)}</p>
              <p className="mt-1 text-lg font-black text-estate-ink">{scopedProperties.length}</p>
            </div>
            <div className="px-4 py-4">
              <Wallet size={17} className="mb-2 text-brand-600" />
              <p className="text-[9px] font-black uppercase text-estate-muted">Cash Flow</p>
              <p className="mt-1 text-lg font-black text-estate-ink">{currencyService.format(monthlyCashFlow, globalCurrency)}</p>
            </div>
            <div className="px-4 py-4">
              <Globe size={17} className="mb-2 text-estate-sage" />
              <p className="text-[9px] font-black uppercase text-estate-muted">Markets</p>
              <p className="mt-1 text-lg font-black text-estate-ink">{countryCount}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-5 px-4 pt-1 md:px-8">
        <div className="estate-panel rounded-lg p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eef0ed] text-estate-navy">
                <SlidersHorizontal size={17} />
              </div>
              <div>
                <p className="text-[9px] font-black uppercase text-brand-600">Portfolio View</p>
                <p className="max-w-[160px] truncate text-xs font-black text-estate-ink">{selectedScope.label}</p>
              </div>
            </div>
            <select
              value={selectedScope.key}
              onChange={(e) => setScopeKey(e.target.value)}
              className="h-11 max-w-[168px] rounded-full border border-[#d8ccba] bg-[#f9f4ea] px-3 text-[11px] font-bold text-estate-ink outline-none"
              aria-label="Portfolio view"
            >
              {scopeOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {formatScopeOptionLabel(option, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {expiringLeases.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-[10px] font-black uppercase text-estate-clay">Lease Expiries</h3>
              {nextLease && <span className="text-[10px] font-bold text-[#8a3d31]">{nextLease.daysRemaining} days</span>}
            </div>
            {expiringLeases.slice(0, 2).map((lease, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 rounded-lg border border-[#e7c7b9] bg-[#fff8f3] p-4 shadow-sm">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f0d1c5] text-estate-clay">
                    <Calendar size={18} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="truncate text-xs font-black text-estate-ink">{lease.address}</h4>
                    <p className="text-[10px] font-bold text-[#8a3d31]">
                      {lease.unitName ? `${lease.unitName} • ` : ''}Ends in {lease.daysRemaining} days
                    </p>
                  </div>
                </div>
                <p className="shrink-0 text-[10px] font-bold text-estate-muted">{new Date(lease.expiryDate).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        )}

        <div className="estate-panel rounded-lg p-4">
          {!aiInsight && !isAnalyzing ? (
            <button onClick={handleGenerateInsight} className="flex w-full items-center justify-between group">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eef0ed] text-estate-navy transition-transform group-hover:scale-105">
                  <Sparkles size={16} />
                </div>
                <span className="text-xs font-black text-estate-ink">{t('analyze_with_ai', lang)}</span>
              </div>
              <ArrowUpRight size={16} className="text-brand-600 transition-colors group-hover:text-estate-ink" />
            </button>
          ) : isAnalyzing ? (
            <div className="flex items-center gap-3 py-1">
              <Loader2 size={16} className="animate-spin text-estate-navy" />
              <span className="text-xs text-estate-navy font-bold animate-pulse">{t('analyzing', lang)}</span>
            </div>
          ) : (
            <div className="animate-fade-in">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles size={12} className="text-brand-500" />
                  <span className="text-[10px] font-black text-brand-600 uppercase">{t('ai_analyst', lang)}</span>
                </div>
                <button onClick={handleGenerateInsight} className="p-1 hover:bg-brand-50 rounded-md transition-colors text-estate-muted">
                  <RefreshCw size={12} />
                </button>
              </div>
              <p className="text-xs text-estate-muted leading-relaxed font-medium">{aiInsight}</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 rounded-lg border border-[#d8ccba] bg-estate-panel p-4 shadow-sm">
          <div>
          <p className="text-[10px] text-brand-600 uppercase font-black mb-1">
            New Deal
          </p>
          <p className="text-xs text-estate-muted">
            Analyze a new investment opportunity and see NOI, Cap Rate and Cash-on-Cash.
          </p>
        </div>
        <button
          onClick={() => setView(ViewState.DEALS)}
          className="shrink-0 px-3 py-2 rounded-full bg-estate-navy text-[#fbf3df] text-[11px] font-bold flex items-center gap-1 shadow-md shadow-estate-navy/20 active:scale-95"
        >
          <Sparkles size={14} /> <span>Analyze</span>
        </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="estate-panel rounded-lg p-4">
           <div className="flex items-center gap-2 mb-3 w-full">
             <Globe size={14} className="text-estate-sage" />
             <h3 className="font-black text-[9px] text-estate-muted uppercase">{countryCurrencyTitle}</h3>
           </div>
           <div className="space-y-1 max-h-[140px] overflow-y-auto no-scrollbar mt-2">
             {countryData.map((item, i) => (
               <div key={item.name} className="flex items-center justify-between gap-2">
                 <div className="flex items-center gap-1.5 min-w-0">
                    <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                    <span className="text-[8px] font-bold text-estate-ink truncate">{item.name}</span>
                 </div>
                 <span className="text-[8px] font-black text-estate-muted shrink-0">
                   {currencyService.format(item.value, item.currency)}
                 </span>
               </div>
             ))}
           </div>
           <p className="mt-3 text-[8px] font-bold text-estate-muted">{countryCurrencySubtitle}</p>
          </div>

          <div className="estate-panel rounded-lg p-4 flex flex-col min-h-[160px]">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
            <Activity size={14} className="text-estate-navy" />
            <h3 className="font-black text-[9px] text-estate-muted uppercase">{t('performance', lang)}</h3>
            </div>
            <select
              value={performanceCountry}
              onChange={(e) => setPerformanceCountry(e.target.value)}
              className="text-[9px] border border-[#e6ddcf] rounded-md px-1 py-0.5 text-estate-muted font-bold bg-[#fffdf7]"
              aria-label="Performance country"
            >
              <option value="All">All</option>
              {allCountries.map((country) => (
                <option key={country} value={country}>{country}</option>
              ))}
            </select>
          </div>
          <div className="flex-1 w-full mt-1">
             <ResponsiveContainer width="100%" height="100%">
               <BarChart data={performanceData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                 <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 8, fontWeight: 'bold', fill: '#667085' }} />
                 <Tooltip 
                    cursor={{ fill: 'transparent' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '10px', fontWeight: 'bold' }}
                    formatter={(val: number) => currencyService.format(val, performanceCurrency)}
                 />
                 <Bar dataKey="income" fill="#1f2a44" radius={[2, 2, 0, 0]} barSize={6} />
                 <Bar dataKey="expense" fill="#9b5744" radius={[2, 2, 0, 0]} barSize={6} />
               </BarChart>
             </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-3 mt-1 pb-1">
             <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-[#1f2a44]" />
                <span className="text-[8px] font-black uppercase text-estate-muted">Inc</span>
             </div>
             <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-[#9b5744]" />
                <span className="text-[8px] font-black uppercase text-estate-muted">Exp</span>
             </div>
          </div>
          </div>
        </div>

        <div className="estate-panel rounded-lg p-4" aria-label={nisByCountryTitle}>
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[9px] font-black uppercase text-brand-600">{nisByCountryTitle}</p>
              <p className="mt-1 text-[10px] font-bold text-estate-muted">{nisByCountrySubtitle}</p>
            </div>
            <div className="rounded-full border border-[#d8ccba] bg-[#f9f4ea] px-3 py-1 text-[9px] font-black text-estate-ink">
              NIS
            </div>
          </div>

          <div className="space-y-3">
            {countryData.map((item) => (
              <div key={item.name} className="rounded-lg border border-[#e6ddcf] bg-[#fffdf7] p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-estate-ink">{item.name}</p>
                    <p className="mt-1 text-[9px] font-bold uppercase text-estate-muted">
                      {item.assetCount} {item.assetCount === 1 ? 'asset' : 'assets'} • {item.currency}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-black text-estate-ink">{currencyService.format(item.valueNis, 'NIS')}</p>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-md bg-[#f4efe5] px-3 py-2">
                    <p className="text-[8px] font-black uppercase text-estate-muted">
                      {lang === 'he' ? 'שווי במטבע מקומי' : 'Local value'}
                    </p>
                    <p className="mt-1 text-[11px] font-black text-estate-ink">{currencyService.format(item.value, item.currency)}</p>
                  </div>
                  <div className="rounded-md bg-[#f4efe5] px-3 py-2">
                    <p className="text-[8px] font-black uppercase text-estate-muted">
                      {lang === 'he' ? 'מחיר קנייה במטבע מקומי' : 'Purchase base'}
                    </p>
                    <p className="mt-1 text-[11px] font-black text-estate-ink">{currencyService.format(item.purchaseValue, item.currency)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {fxImpactByCountry.length > 0 && (
          <div className="estate-panel rounded-lg p-4" aria-label={fxImpactTitle}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[9px] font-black uppercase text-brand-600">{fxImpactTitle}</p>
                <p className="mt-1 text-[10px] font-bold text-estate-muted">{fxImpactSubtitle}</p>
              </div>
              <div className="rounded-full border border-[#d8ccba] bg-[#f9f4ea] px-3 py-1 text-[9px] font-black text-estate-ink">
                FX
              </div>
            </div>

            <div className="space-y-3">
              {fxImpactByCountry.map((item) => {
                const positive = item.impactNis >= 0;
                return (
                  <div key={`${item.country}-${item.currency}`} className="rounded-lg border border-[#e6ddcf] bg-[#fffdf7] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-black text-estate-ink">{item.country} • {item.currency}</p>
                        <p className="mt-1 text-[9px] font-bold uppercase text-estate-muted">
                          {item.assetCount} {item.assetCount === 1 ? 'asset' : 'assets'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`text-sm font-black ${positive ? 'text-brand-700' : 'text-red-600'}`}>
                          {formatPercent(item.changePct)}
                        </p>
                        <p className={`mt-1 text-[10px] font-black ${positive ? 'text-brand-700' : 'text-red-600'}`}>
                          {currencyService.format(item.impactNis, 'NIS')}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-md bg-[#f4efe5] px-3 py-2">
                        <p className="text-[8px] font-black uppercase text-estate-muted">
                          {lang === 'he' ? 'שער רכישה' : 'Purchase rate'}
                        </p>
                        <p className="mt-1 text-[11px] font-black text-estate-ink">{item.purchaseRate.toFixed(4)}</p>
                      </div>
                      <div className="rounded-md bg-[#f4efe5] px-3 py-2">
                        <p className="text-[8px] font-black uppercase text-estate-muted">
                          {lang === 'he' ? 'שער נוכחי' : 'Current rate'}
                        </p>
                        <p className="mt-1 text-[11px] font-black text-estate-ink">{item.currentRate.toFixed(4)}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
