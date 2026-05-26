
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

function getCountryCurrency(country: string, fallback: CurrencyCode): CurrencyCode {
  const normalized = normalizeCountry(country);
  if (normalized === 'Israel') return 'NIS';
  if (normalized === 'USA') return 'USD';
  if (normalized === 'Germany') return 'EUR';
  return fallback;
}

function getPartnerKey(partner: Partner): string {
  return partner.uid || partner.name;
}

function getPartnerLabel(partner: Partner): string {
  return partner.name || partner.uid || 'Unnamed partner';
}

function isCompanyPartner(partner: Partner, company: Company): boolean {
  return partner.uid === company.id || partner.name === company.name;
}

function getAllPartners(properties: Property[]): Partner[] {
  const map = new Map<string, Partner>();
  properties.forEach((property) => {
    property.partners?.forEach((partner) => {
      const key = getPartnerKey(partner);
      if (!map.has(key)) map.set(key, partner);
    });
  });
  return Array.from(map.values()).sort((a, b) => getPartnerLabel(a).localeCompare(getPartnerLabel(b)));
}

function getScopeShare(property: Property, option: DashboardScopeOption): number {
  if (option.type === 'all') return 100;
  if (option.type === 'company') {
    if (!option.company) return 0;
    const companyMatches =
      property.holdingCompany === option.company.id ||
      property.holdingCompany === option.company.name;
    const companyAssetShare =
      property.partners?.find((partner) => isCompanyPartner(partner, option.company!))?.percentage ??
      (companyMatches ? 100 : 0);
    return (companyAssetShare * option.company.userOwnership) / 100;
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
    companies
      .filter((company) => company.userOwnership > 0)
      .forEach((company) => {
        options.push({
          key: `company:${company.id}`,
          label: company.name,
          type: 'company',
          company,
        });
      });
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
  }, [companies, partnerOptions]);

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
      const marketValueLocal = currencyService.convert(p.marketValue, p.currency, targetCurrency);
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

  const countryData = useMemo(() => {
    const map: Record<string, { currency: CurrencyCode; value: number }> = {};
    scopedProperties.forEach(p => {
      const countryKey = normalizeCountry(p.country);
      const targetCurrency = getCountryCurrency(countryKey, p.currency);
      const scopePercentage = getScopeShare(p, selectedScope);
      const val = currencyService.convert(p.marketValue * (scopePercentage / 100), p.currency, targetCurrency);
      if (!map[countryKey]) {
        map[countryKey] = { currency: targetCurrency, value: 0 };
      }
      map[countryKey].value += val;
    });
    return Object.entries(map)
      .map(([country, data]) => ({ name: country, currency: data.currency, value: data.value }))
      .sort((a, b) => b.value - a.value);
  }, [scopedProperties, selectedScope]);

  const allCountries = useMemo(() => {
    return Array.from(new Set(scopedProperties.map((p) => normalizeCountry(p.country)).filter(Boolean))).sort();
  }, [scopedProperties]);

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
      const scopedValue = property.marketValue * (scopePercentage / 100);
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

  const COLORS = ['#a45f24', '#6f7d3c', '#b68a35', '#9f4a3a', '#4f6f65'];

  return (
    <div className="min-h-full animate-fade-in bg-[#16110d] pb-32">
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
      <section className="px-4 pt-5 pb-7 text-[#fff8ec]">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.28em] text-[#c8a96b]">Real Estate Manager</p>
            <h1 className="mt-1 text-2xl font-black text-[#fff8ec]">{t('dashboard', lang)}</h1>
            <p className="text-[11px] font-bold text-[#b9ad9d]">{selectedScope.label}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === 'en' ? 'he' : 'en')}
              className="h-10 w-10 rounded-full border border-[#6f5834] bg-[#241c14] text-sm shadow-sm"
              aria-label="Language"
            >
              {lang === 'en' ? '🇮🇱' : '🇺🇸'}
            </button>
            <button
              onClick={() => setView(ViewState.SETTINGS)}
              className="h-10 w-10 rounded-full border border-[#6f5834] bg-[#241c14] text-[#d7c199] shadow-sm"
              aria-label="Settings"
            >
              <Settings size={18} className="mx-auto" />
            </button>
          </div>
        </header>

        <div className="mt-5 overflow-hidden rounded-[28px] border border-[#5d4527] bg-[#211810] shadow-2xl">
          <div className="border-b border-[#44321f] px-5 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[9px] font-black uppercase tracking-[0.24em] text-[#c8a96b]">
                  Portfolio Value
                </p>
                <p className="mt-1 truncate text-xs font-bold text-[#b9ad9d]">{selectedScope.label}</p>
              </div>
              <select
                value={globalCurrency}
                onChange={(e) => setGlobalCurrency(e.target.value as CurrencyCode)}
                className="h-10 rounded-full border border-[#725739] bg-[#16110d] px-3 text-[10px] font-black uppercase tracking-widest text-[#f5dfb7] outline-none"
                aria-label="Global currency"
              >
                <option value="NIS">₪ NIS</option>
                <option value="USD">$ USD</option>
                <option value="EUR">€ EUR</option>
              </select>
            </div>
            <div className="mt-4 text-4xl font-black tracking-tight text-[#fff8ec]">
              {currencyService.format(totalScopedAssetValue, globalCurrency)}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#b9ad9d]">
                Net equity {currencyService.format(totalMyEquity, globalCurrency)}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#b9ad9d]">
                Debt {currencyService.format(totalScopedDebt, globalCurrency)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[#44321f]">
            <div className="px-4 py-4">
              <Building2 size={17} className="mb-2 text-[#c8a96b]" />
              <p className="text-[9px] font-black uppercase tracking-widest text-[#8d8071]">{t('properties', lang)}</p>
              <p className="mt-1 text-lg font-black text-[#fff8ec]">{scopedProperties.length}</p>
            </div>
            <div className="px-4 py-4">
              <Wallet size={17} className="mb-2 text-[#7d9a7a]" />
              <p className="text-[9px] font-black uppercase tracking-widest text-[#8d8071]">Cash Flow</p>
              <p className="mt-1 text-lg font-black text-[#fff8ec]">{currencyService.format(monthlyCashFlow, globalCurrency)}</p>
            </div>
            <div className="px-4 py-4">
              <Globe size={17} className="mb-2 text-[#9eb7b1]" />
              <p className="text-[9px] font-black uppercase tracking-widest text-[#8d8071]">Markets</p>
              <p className="mt-1 text-lg font-black text-[#fff8ec]">{countryCount}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="-mt-3 space-y-5 rounded-t-[30px] bg-[#f4eadb] px-4 pt-5">
        <div className="rounded-[22px] border border-[#dfcbb0] bg-[#fffaf3] p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#241c14] text-[#d8bc83]">
                <SlidersHorizontal size={17} />
              </div>
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.22em] text-[#9b7b4b]">Portfolio View</p>
                <p className="max-w-[160px] truncate text-xs font-black text-[#211810]">{selectedScope.label}</p>
              </div>
            </div>
            <select
              value={selectedScope.key}
              onChange={(e) => setScopeKey(e.target.value)}
              className="h-11 max-w-[168px] rounded-full border border-[#dfcbb0] bg-[#f8f0e4] px-3 text-[11px] font-bold text-[#2a2118] outline-none"
              aria-label="Portfolio view"
            >
              {scopeOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.type === 'company' ? `Company: ${option.label}` : option.type === 'partner' ? `Partner: ${option.label}` : option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {expiringLeases.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-[10px] font-black uppercase tracking-[0.22em] text-[#8a3027]">Lease Expiries</h3>
              {nextLease && <span className="text-[10px] font-bold text-[#8a3027]">{nextLease.daysRemaining} days</span>}
            </div>
            {expiringLeases.slice(0, 2).map((lease, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 rounded-2xl border border-[#e6c8bc] bg-[#fff7f2] p-4 shadow-sm">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#3b211d] text-[#f2c0a9]">
                    <Calendar size={18} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="truncate text-xs font-black text-[#2a1714]">{lease.address}</h4>
                    <p className="text-[10px] font-bold text-[#8a3027]">
                      {lease.unitName ? `${lease.unitName} • ` : ''}Ends in {lease.daysRemaining} days
                    </p>
                  </div>
                </div>
                <p className="shrink-0 text-[10px] font-bold text-[#5c5147]">{new Date(lease.expiryDate).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-[22px] border border-[#dfcbb0] bg-[#fffaf3] p-4 shadow-sm">
          {!aiInsight && !isAnalyzing ? (
            <button onClick={handleGenerateInsight} className="flex w-full items-center justify-between group">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2a2118] text-[#d8bc83] transition-transform group-hover:scale-105">
                  <Sparkles size={16} />
                </div>
                <span className="text-xs font-black text-[#2a2118]">{t('analyze_with_ai', lang)}</span>
              </div>
              <ArrowUpRight size={16} className="text-[#9b7b4b] transition-colors group-hover:text-[#2a2118]" />
            </button>
          ) : isAnalyzing ? (
            <div className="flex items-center gap-3 py-1">
              <Loader2 size={16} className="animate-spin text-brand-500" />
              <span className="text-xs text-brand-600 font-bold animate-pulse">{t('analyzing', lang)}</span>
            </div>
          ) : (
            <div className="animate-fade-in">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles size={12} className="text-brand-500" />
                  <span className="text-[10px] font-black text-brand-600 uppercase tracking-widest">{t('ai_analyst', lang)}</span>
                </div>
                <button onClick={handleGenerateInsight} className="p-1 hover:bg-amber-50 rounded-md transition-colors text-stone-400">
                  <RefreshCw size={12} />
                </button>
              </div>
              <p className="text-xs text-stone-700 leading-relaxed font-medium">{aiInsight}</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 rounded-[22px] border border-dashed border-[#d2b174] bg-[#fff2dc] p-4">
          <div>
          <p className="text-[10px] text-brand-600 uppercase font-black tracking-widest mb-1">
            New Deal
          </p>
          <p className="text-xs text-stone-700">
            Analyze a new investment opportunity and see NOI, Cap Rate and Cash-on-Cash.
          </p>
        </div>
        <button
          onClick={() => setView(ViewState.DEALS)}
          className="shrink-0 px-3 py-2 rounded-full bg-[#211810] text-[#f7e1b7] text-[11px] font-bold flex items-center gap-1 shadow-md active:scale-95"
        >
          <Sparkles size={14} /> <span>Analyze</span>
        </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-[22px] border border-[#dfcbb0] bg-[#fffaf3] p-4 shadow-sm">
           <div className="flex items-center gap-2 mb-3 w-full">
             <Globe size={14} className="text-[#6f7d3c]" />
             <h3 className="font-black text-[9px] text-stone-500 uppercase tracking-widest">{t('regions', lang)}</h3>
           </div>
           <div className="space-y-1 max-h-[140px] overflow-y-auto no-scrollbar mt-2">
             {countryData.map((item, i) => (
               <div key={item.name} className="flex items-center justify-between gap-1">
                 <div className="flex items-center gap-1.5 min-w-0">
                    <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                    <span className="text-[8px] font-bold text-stone-700 truncate">{item.name}</span>
                 </div>
                 <span className="text-[8px] font-black text-stone-500 shrink-0">{currencyService.format(currencyService.convert(item.value, item.currency, globalCurrency), globalCurrency)}</span>
               </div>
             ))}
           </div>
          </div>

          <div className="rounded-[22px] border border-[#dfcbb0] bg-[#fffaf3] p-4 shadow-sm flex flex-col min-h-[160px]">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
            <Activity size={14} className="text-brand-600" />
            <h3 className="font-black text-[9px] text-stone-500 uppercase tracking-widest">{t('performance', lang)}</h3>
            </div>
            <select
              value={performanceCountry}
              onChange={(e) => setPerformanceCountry(e.target.value)}
              className="text-[9px] border border-[#eadfce] rounded-md px-1 py-0.5 text-stone-600 font-bold bg-[#fffaf3]"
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
                 <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 8, fontWeight: 'bold', fill: '#9ca3af' }} />
                 <Tooltip 
                    cursor={{ fill: 'transparent' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '10px', fontWeight: 'bold' }}
                    formatter={(val: number) => currencyService.format(val, performanceCurrency)}
                 />
                 <Bar dataKey="income" fill="#6f7d3c" radius={[2, 2, 0, 0]} barSize={6} />
                 <Bar dataKey="expense" fill="#9f4a3a" radius={[2, 2, 0, 0]} barSize={6} />
               </BarChart>
             </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-3 mt-1 pb-1">
             <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-[#6f7d3c]" />
                <span className="text-[8px] font-black uppercase text-stone-500">Inc</span>
             </div>
             <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-[#9f4a3a]" />
                <span className="text-[8px] font-black uppercase text-stone-500">Exp</span>
             </div>
          </div>
          </div>
        </div>
      </section>
    </div>
  );
};
