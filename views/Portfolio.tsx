
import React, { Suspense, lazy, useMemo, useState } from 'react';
import { Card } from '../components/Card';
import { Property, Transaction, CurrencyCode, PropertyType, Language } from '../types';
import { Plus, ArrowRight, Home, MapPin, Layers, Briefcase, Loader2 } from 'lucide-react';
import { currencyService } from '../services/currencyService';
import { t, translateCountry, translatePropertyType } from '../services/translationService';

const AssetsMap = lazy(() => import('../components/AssetsMap').then((module) => ({ default: module.AssetsMap })));

interface PortfolioProps {
  properties: Property[];
  transactions: Transaction[];
  onRefresh: () => void;
  globalCurrency: CurrencyCode;
  onSelectProperty: (p: Property) => void;
  lang: Language;
  onAddProperty?: () => void;
}

export const Portfolio: React.FC<PortfolioProps> = ({ properties, transactions, onRefresh, globalCurrency, onSelectProperty, lang, onAddProperty }) => {
  const [filterType, setFilterType] = useState<PropertyType | 'All'>('All');
  const [ownerFilter, setOwnerFilter] = useState<string>('All');
  const [showMap, setShowMap] = useState(false);

  const getOwnerName = (property: Property): string => {
    if (property.holdingCompany?.trim()) return property.holdingCompany.trim();
    if (property.partners && property.partners.length > 0) return property.partners[0].name || 'Private';
    return 'Private';
  };

  const uiText = {
    ownerFilter: t('owner_filter', lang),
    allOwners: t('all_owners', lang),
    privateOwnership: t('private_ownership', lang),
    ownerLabel: t('owner', lang),
    privateKeyword: lang === 'he' ? 'פרטי' : 'private',
  };

  const ownerOptions = Array.from(
    new Set(properties.map((p) => getOwnerName(p)).filter(Boolean))
  );

  const normalizeType = (type: unknown): PropertyType => {
    const normalized = String(type || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
    if (normalized === 'residential') return 'Residential';
    if (normalized === 'commercial') return 'Commercial';
    if (normalized === 'shop') return 'Shop';
    if (normalized === 'logistics') return 'Logistics';
    if (normalized === 'land') return 'Land';
    if (normalized === 'foreign') return 'Foreign';
    if (normalized === 'pension fund' || normalized === 'pension') return 'Pension Fund';
    return 'Commercial';
  };

  const typeOptions = useMemo(() => {
    const preferred: PropertyType[] = ['Residential', 'Commercial', 'Shop', 'Land', 'Foreign', 'Logistics', 'Pension Fund'];
    const existing = new Set(properties.map((property) => normalizeType(property.type)));
    return preferred.filter((type) => existing.has(type));
  }, [properties]);

  const filteredByType =
    filterType === 'All' ? properties : properties.filter((p) => normalizeType(p.type) === filterType);

  const filteredProperties = filteredByType.filter((p) => {
    if (ownerFilter === 'All') return true;
    if (ownerFilter === 'Private') {
      const owner = getOwnerName(p).toLowerCase();
      return owner === 'private' || owner === 'פרטי' || owner === uiText.privateKeyword;
    }
    return getOwnerName(p) === ownerFilter;
  });

  const getDisplayValue = (property: Property): number => {
    return property.marketValue > 0 ? property.marketValue : property.purchasePrice;
  };

  const calculateCapRate = (property: Property): string => {
    let projectedAnnualIncome = 0;
    if (property.units && property.units.length > 0) {
      projectedAnnualIncome = property.units.reduce((sum, u) => sum + (u.lease?.monthlyRent || 0), 0) * 12;
    } else if (property.lease) {
      projectedAnnualIncome = property.lease.monthlyRent * 12;
    }

    if (projectedAnnualIncome === 0) {
      const propTxs = transactions.filter(t => t.propertyId === property.id && t.type === 'income');
      projectedAnnualIncome = propTxs.reduce((sum, t) => sum + t.amount, 0);
    }

    const propExpenses = transactions.filter(t => t.propertyId === property.id && t.type === 'expense' && t.category !== 'Mortgage');
    const annualExpenses = propExpenses.reduce((sum, t) => sum + t.amount, 0);
    
    const netIncome = projectedAnnualIncome - annualExpenses;
    const assetValue = getDisplayValue(property);
    if (assetValue === 0) return "0.0";
    
    const capRate = (netIncome / assetValue) * 100;
    return Math.max(0, capRate).toFixed(1);
  };

  const getFlag = (country: string) => {
    const flags: Record<string, string> = { 'USA': '🇺🇸', 'UK': '🇬🇧', 'Israel': '🇮🇱', 'Canada': '🇨🇦', 'Germany': '🇩🇪' };
    return flags[country] || '🏳️';
  };

  const totalFilteredValue = filteredProperties.reduce((sum, property) => {
    return sum + currencyService.convert(getDisplayValue(property), property.currency, globalCurrency);
  }, 0);
  const filteredAssetLabel = `${filteredProperties.length} ${filteredProperties.length === 1 ? t('asset_singular', lang) : t('asset_plural', lang)}`;

  return (
    <div className="pb-32 animate-fade-in relative estate-surface min-h-full">
      <div className="mx-auto max-w-6xl p-4 md:p-8">
      <header className="flex justify-between items-start mb-5">
        <div>
          <p className="text-[9px] font-black uppercase text-brand-600">{t('asset_register', lang)}</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-estate-ink">{t('portfolio', lang)}</h1>
          <p className="text-xs text-estate-muted font-medium">{properties.length} {t('active_assets', lang)}</p>
        </div>
        <button 
          onClick={onAddProperty}
          className="bg-estate-navy text-[#fbf3df] px-5 py-2.5 rounded-full text-sm font-bold flex items-center gap-1.5 shadow-lg shadow-estate-navy/20 active:scale-95 transition-all"
        >
          <Plus size={18} strokeWidth={2.5} />
          <span>{t('add_property', lang)}</span>
        </button>
      </header>

      <section className="estate-panel rounded-lg p-4 mb-5 border-t-4 border-t-estate-navy">
        <p className="text-[9px] font-black uppercase text-brand-600 mb-1">{t('filtered_value', lang)}</p>
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-3xl font-black text-estate-ink">
            {currencyService.format(totalFilteredValue, globalCurrency)}
          </h2>
          <span className="rounded-full bg-[#f3ead8] px-3 py-1 text-[10px] font-black text-brand-700">
            {filteredAssetLabel}
          </span>
        </div>
      </section>

      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={() => setShowMap((prev) => !prev)}
          className="px-4 py-2 rounded-full text-xs font-bold bg-estate-panel border border-[#ded6c8] text-estate-ink flex items-center gap-2 shadow-sm"
        >
          <MapPin size={14} />
          <span>{showMap ? t('hide_map', lang) : t('show_map', lang)}</span>
        </button>
      </div>

      {showMap && (
        <Suspense fallback={<MapLoading lang={lang} />}>
          <AssetsMap properties={filteredProperties} onSelectProperty={onSelectProperty} lang={lang} />
        </Suspense>
      )}

      {/* Filter Bar */}
      <div className="flex overflow-x-auto space-x-2 gap-2 mb-6 no-scrollbar pb-2">
         {['All', ...typeOptions].map(type => (
           <button
             key={type}
             onClick={() => setFilterType(type as any)}
             className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${filterType === type ? 'bg-estate-navy text-[#fbf3df] shadow-md' : 'bg-estate-panel text-estate-muted border border-[#ded6c8]'}`}
           >
             {type === 'All' ? t('filter_all', lang) : translatePropertyType(type, lang)}
           </button>
         ))}
      </div>

      <div className="mb-4">
        <label className="block text-[10px] text-estate-muted uppercase font-black mb-2">
          {uiText.ownerFilter}
        </label>
        <select
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value)}
          aria-label={uiText.ownerFilter}
          className="w-full p-3 estate-input rounded-lg font-medium text-estate-ink outline-none"
        >
          <option value="All">{uiText.allOwners}</option>
          <option value="Private">{uiText.privateOwnership}</option>
          {ownerOptions.map((owner) => (
            <option key={owner} value={owner}>
              {owner}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredProperties.map(property => {
          const myPartner = property.partners?.find(p => p.hasAccess);
          const mySharePct = myPartner ? myPartner.percentage : 100;
          const roi = calculateCapRate(property);
          const isSplit = property.units && property.units.length > 0;
          const ownerName = getOwnerName(property);

          return (
          <Card key={property.id} className="relative overflow-hidden group" onClick={() => onSelectProperty(property)}>
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-lg bg-[#eef0ed] flex items-center justify-center text-estate-navy group-hover:bg-[#e7eadf] transition-colors">
                  <Home size={24} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-estate-ink text-sm leading-tight mb-0.5 truncate">{property.address}</h3>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-[10px] text-estate-muted font-bold uppercase">
                      <span>{getFlag(property.country)} {translateCountry(property.country, lang)}</span>
                      <span className="text-[#b6aa99]">•</span>
                      <span>{translatePropertyType(property.type, lang)}</span>
                    </div>
                    {property.holdingCompany && (
                      <div className="flex items-center gap-1 text-[9px] font-black text-brand-700 uppercase bg-[#f3ead8] px-1.5 py-0.5 rounded w-fit">
                        <Briefcase size={10} />
                        <span className="truncate max-w-[120px]">{property.holdingCompany}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className={`px-2 py-1 rounded text-[10px] font-black border ${
                parseFloat(roi) > 5 ? 'bg-[#eef3e7] text-estate-sage border-[#d9e3cf]' : 'bg-[#fff1df] text-brand-700 border-[#ead2ae]'
              }`}>
                {roi}% ROI
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-4">
              <div className="bg-[#fbf8f1] p-3 rounded-lg border border-[#e6ddcf]">
                <p className="text-[10px] text-estate-muted uppercase font-bold mb-0.5">{t('total_value', lang)}</p>
                <p className="font-bold text-estate-ink text-sm">{currencyService.format(getDisplayValue(property), property.currency)}</p>
              </div>
              <div className="bg-[#f6f0e4] p-3 rounded-lg border border-[#dcc8a5]">
                <p className="text-[10px] text-brand-700 uppercase font-bold mb-0.5">{t('my_share', lang)} ({mySharePct}%)</p>
                <p className="font-bold text-estate-ink text-sm">
                  {currencyService.format(getDisplayValue(property) * (mySharePct / 100), property.currency)}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between">
               <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-[#eef0ed] flex items-center justify-center text-estate-sage">
                    <Layers size={10} />
                  </div>
                  <span className="text-[10px] font-bold text-estate-muted">
                    {uiText.ownerLabel}: {ownerName}
                  </span>
               </div>
               <span className="text-[10px] text-estate-muted font-bold">
                 {isSplit ? `${property.units?.length} ${t('units', lang)}` : `${t('single_asset', lang)} ${translatePropertyType(property.type, lang)}`}
               </span>
               <ArrowRight size={16} className={`text-[#b6aa99] group-hover:text-estate-navy transition-all ${lang === 'he' ? 'rotate-180 group-hover:-translate-x-1' : 'group-hover:translate-x-1'}`} />
            </div>
          </Card>
        )})}
      </div>
      </div>
    </div>
  );
};

const MapLoading = ({ lang }: { lang: Language }) => (
  <div className="estate-panel rounded-lg p-4 mb-4 h-72 flex flex-col items-center justify-center text-estate-ink">
    <Loader2 className="animate-spin mb-3 text-estate-navy" size={24} />
    <p className="text-[10px] font-black uppercase text-brand-600">{t('loading_map', lang)}</p>
  </div>
);
