
import React, { useState, useEffect } from 'react';
import { Property, PropertyType, CurrencyCode, Partner, MortgageMix, PropertyUnit, Lease, Language, Company } from '../types';
import { ArrowLeft, Check, Plus, Trash2, AlertTriangle, Loader2, Layers, Landmark, Users, Briefcase } from 'lucide-react';
import { t } from '../services/translationService';
import { currencyService } from '../services/currencyService';

interface PropertyEditorProps {
  property?: Property | null;
  onSave: () => void;
  onCancel: () => void;
  lang: Language; 
  service: any;
}

function defaultCurrencyForCountry(country: string): CurrencyCode {
  if (country === 'Israel') return 'NIS';
  if (country === 'Germany') return 'EUR';
  return 'USD';
}

function defaultPurchaseRateForCurrency(currency: CurrencyCode): string {
  if (currency === 'NIS') return '1';
  const rate = currencyService.getRates()[currency];
  return rate ? String(rate) : '';
}

export const PropertyEditor: React.FC<PropertyEditorProps> = ({ property, onSave, onCancel, lang, service }) => {
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('USA');
  const [type, setType] = useState<PropertyType>('Residential');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [purchaseExchangeRate, setPurchaseExchangeRate] = useState('');
  const [marketValue, setMarketValue] = useState('');
  const [incomeTaxRate, setIncomeTaxRate] = useState('25');
  const [propertyTaxRate, setPropertyTaxRate] = useState('1.0');
  const [holdingCompany, setHoldingCompany] = useState('');
  
  const [availableCompanies, setAvailableCompanies] = useState<Company[]>([]);
  
  const [bankName, setBankName] = useState('');
  const [loanBalance, setLoanBalance] = useState('');
  const [monthlyMortgage, setMonthlyMortgage] = useState('');
  const [mortgageInterestRate, setMortgageInterestRate] = useState('');
  const [mix, setMix] = useState<MortgageMix>({ fixedPercent: 100, variablePercent: 0, primePercent: 0 });
  
  const [myPercentage, setMyPercentage] = useState<number>(100);
  const [partners, setPartners] = useState<Partner[]>([]);
  
  const [units, setUnits] = useState<PropertyUnit[]>([]);
  const [isSplit, setIsSplit] = useState(false);
  const [lease, setLease] = useState<Lease>({ tenantName: '', monthlyRent: 0, expirationDate: new Date().toISOString() });

  const [errors, setErrors] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    service.getCompanies().then(setAvailableCompanies);

    if (property) {
      setAddress(property.address);
      setCountry(property.country);
      setType(property.type);
      setCurrency(property.currency);
      setPurchasePrice(property.purchasePrice.toString());
      const inferredPurchaseRate =
        property.purchasePrice > 0 && property.purchasePriceNIS
          ? property.purchasePriceNIS / property.purchasePrice
          : undefined;
      setPurchaseExchangeRate(
        property.purchaseExchangeRate?.toString() ||
        inferredPurchaseRate?.toString() ||
        (property.currency === 'NIS' ? '1' : '')
      );
      setMarketValue(property.marketValue.toString());
      setIncomeTaxRate(property.incomeTaxRate.toString());
      setPropertyTaxRate(property.propertyTaxRate.toString());
      setHoldingCompany(property.holdingCompany || '');
      setBankName(property.bankName || '');
      setLoanBalance(property.loanBalance?.toString() || '');
      setMonthlyMortgage(property.monthlyMortgage?.toString() || '');
      setMortgageInterestRate(property.mortgageInterestRate?.toString() || '');
      setMix(property.mortgageMix || { fixedPercent: 100, variablePercent: 0, primePercent: 0 });
      
      const me = property.partners?.find(p => p.hasAccess);
      if (me) {
        setMyPercentage(me.percentage);
        setPartners(property.partners?.filter(p => !p.hasAccess) || []);
      } else {
        setMyPercentage(100);
        setPartners([]);
      }

      setUnits(property.units || []);
      setIsSplit(!!property.units && property.units.length > 0);
      if (property.lease) setLease(property.lease);
    }
  }, [property, service]);

  useEffect(() => {
    if (property) return;
    setPurchaseExchangeRate(defaultPurchaseRateForCurrency(currency));
  }, [currency, property]);

  const handleCompanyChange = (companyName: string) => {
    setHoldingCompany(companyName);
    const selected = availableCompanies.find(c => c.name === companyName);
    if (selected) {
      setMyPercentage(selected.userOwnership);
    }
  };

  const addPartner = () => {
    setPartners([...partners, { uid: Math.random().toString(), name: '', percentage: 0, hasAccess: false }]);
  };

  const removePartner = (idx: number) => {
    setPartners(partners.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    const newErrors: string[] = [];
    if (!address.trim()) newErrors.push("Address is required.");

    const purchasePriceValue = parseFloat(purchasePrice) || 0;
    const purchaseExchangeRateValue = parseFloat(purchaseExchangeRate);
    const effectivePurchaseExchangeRate =
      currency === 'NIS'
        ? 1
        : Number.isFinite(purchaseExchangeRateValue) && purchaseExchangeRateValue > 0
          ? purchaseExchangeRateValue
          : undefined;

    if (currency !== 'NIS' && purchasePriceValue > 0 && !effectivePurchaseExchangeRate) {
      newErrors.push(
        lang === 'he'
          ? 'חובה להזין שער רכישה כדי לחשב את מחיר הקנייה בשקלים.'
          : 'Purchase FX rate is required to calculate the NIS purchase basis.'
      );
    }
    
    const partnerTotal = partners.reduce((sum, p) => sum + (p.percentage || 0), 0);
    const grandTotal = myPercentage + partnerTotal;
    
    if (grandTotal > 100) {
      newErrors.push(`Total ownership cannot exceed 100% (Currently: ${grandTotal}%)`);
    }
    
    if (newErrors.length > 0) { setErrors(newErrors); return; }

    setIsSaving(true);
    
    const finalPartners: Partner[] = [
      { uid: 'me', name: 'Me', percentage: myPercentage, hasAccess: true },
      ...partners
    ];

    const marketValueValue = parseFloat(marketValue);
    const effectiveMarketValue = Number.isFinite(marketValueValue) && marketValueValue > 0
      ? marketValueValue
      : purchasePriceValue;
    const calculatedPurchasePriceNIS = purchasePriceValue * (effectivePurchaseExchangeRate ?? 1);
    const payload: Omit<Property, 'id'> = {
      userId: 'user1',
      address, country, type, currency,
      purchasePrice: purchasePriceValue,
      purchasePriceNIS: calculatedPurchasePriceNIS,
      purchaseExchangeRate: effectivePurchaseExchangeRate,
      marketValue: effectiveMarketValue,
      incomeTaxRate: parseFloat(incomeTaxRate) || 0,
      propertyTaxRate: parseFloat(propertyTaxRate) || 0,
      holdingCompany,
      bankName,
      loanBalance: parseFloat(loanBalance) || 0,
      monthlyMortgage: parseFloat(monthlyMortgage) || 0,
      mortgageInterestRate: parseFloat(mortgageInterestRate) || 0,
      mortgageMix: mix,
      partners: finalPartners,
      units: isSplit ? units : undefined,
      lease: isSplit ? undefined : (lease.tenantName ? lease : undefined),
      documents: property?.documents || []
    };

    try {
      if (property?.id) await service.updateProperty({ ...payload, id: property.id });
      else await service.addProperty(payload);
      onSave();
    } catch (err: any) {
      setErrors([err.message || "Failed to save."]);
    } finally { setIsSaving(false); }
  };

  const purchasePriceValue = parseFloat(purchasePrice) || 0;
  const purchaseExchangeRateValue = parseFloat(purchaseExchangeRate);
  const currentExchangeRate = currencyService.getRates()[currency];
  const currentPurchaseValueNIS = currencyService.convert(purchasePriceValue, currency, 'NIS');
  const effectivePurchaseExchangeRate =
    currency === 'NIS'
      ? 1
      : Number.isFinite(purchaseExchangeRateValue) && purchaseExchangeRateValue > 0
        ? purchaseExchangeRateValue
        : undefined;
  const historicalValueFromRate =
    purchasePriceValue > 0 && effectivePurchaseExchangeRate
      ? purchasePriceValue * effectivePurchaseExchangeRate
      : undefined;
  const purchaseFxDelta = historicalValueFromRate ? currentPurchaseValueNIS - historicalValueFromRate : 0;
  const purchaseFxRateChangePct =
    currency !== 'NIS' && effectivePurchaseExchangeRate
      ? ((currentExchangeRate - effectivePurchaseExchangeRate) / effectivePurchaseExchangeRate) * 100
      : 0;
  const formattedPurchaseFxRateChangePct = `${purchaseFxRateChangePct > 0 ? '+' : ''}${purchaseFxRateChangePct.toFixed(1)}%`;

  const handleDelete = async () => {
    if (!property?.id || typeof service.deleteProperty !== 'function') return;
    const confirmMsg =
      lang === 'he'
        ? 'למחוק את הנכס הזה לצמיתות? הפעולה תמחק גם נתונים קשורים.'
        : 'Delete this property permanently? Related data may also be removed.';
    const ok = window.confirm(confirmMsg);
    if (!ok) return;

    setIsDeleting(true);
    setErrors([]);
    try {
      await service.deleteProperty(property.id);
      onSave();
    } catch (err: any) {
      setErrors([err.message || (lang === 'he' ? 'מחיקת הנכס נכשלה.' : 'Failed to delete property.')]);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="h-full flex flex-col estate-surface">
      <div className="bg-estate-panel/95 text-estate-ink p-4 pt-[calc(1rem+env(safe-area-inset-top))] border-b border-[#ded6c8] sticky top-0 z-10 flex items-center justify-between glass">
        <div className="flex items-center gap-2">
          <button onClick={onCancel} className="p-2 -ml-2 text-estate-navy hover:bg-[#f3ead8] rounded-full"><ArrowLeft size={20} /></button>
          <h1 className="font-bold text-lg">{property ? t('edit_property', lang) : t('add_property', lang)}</h1>
        </div>
        <div className="flex items-center gap-2">
          {property?.id && (
            <button
              onClick={handleDelete}
              disabled={isDeleting || isSaving}
              className="border border-red-200 text-red-600 bg-red-50 px-3 py-2 rounded-full text-sm font-bold flex items-center gap-2 active:scale-95 disabled:opacity-50"
            >
              {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
              <span>{lang === 'he' ? 'מחיקה' : 'Delete'}</span>
            </button>
          )}
          <button onClick={handleSave} disabled={isSaving || isDeleting} className="bg-estate-navy text-[#fbf3df] px-6 py-2 rounded-full text-sm font-black flex items-center gap-2 shadow-sm shadow-estate-navy/20 active:scale-95 disabled:opacity-50">
          {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          <span>{t('save', lang)}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-6 no-scrollbar">
        {errors.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex gap-3"><AlertTriangle className="text-red-500 shrink-0" size={20} /><div className="text-xs text-red-600 font-bold">{errors.join(', ')}</div></div>
        )}

        {/* BASIC INFO */}
        <section className="estate-panel p-5 rounded-lg space-y-4">
          <h3 className="font-black text-[10px] text-estate-muted uppercase border-b border-[#e6ddcf] pb-2">General Info</h3>
          <div className="space-y-3">
            <input value={address} onChange={e => setAddress(e.target.value)} className="w-full p-3 estate-input rounded-lg text-sm font-medium" placeholder={t('address', lang)} />

            <div className="flex flex-col gap-2">
               <label className="text-[9px] font-black text-estate-muted uppercase">{t('holding_company', lang)}</label>
               <div className="flex items-center gap-2 estate-input p-1 rounded-lg">
                  <Briefcase size={16} className="text-estate-muted ml-2" />
                  {availableCompanies.length > 0 ? (
                    <select 
                      value={holdingCompany} 
                      onChange={e => handleCompanyChange(e.target.value)}
                      className="w-full p-2 bg-transparent outline-none text-sm font-medium appearance-none"
                    >
                      <option value="">Personal Ownership (None)</option>
                      {availableCompanies.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>
                  ) : (
                    <input 
                      value={holdingCompany} 
                      onChange={e => setHoldingCompany(e.target.value)} 
                      className="bg-transparent text-sm w-full p-2 outline-none font-medium" 
                      placeholder="Enter Holding Company Name" 
                    />
                  )}
               </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <select
                value={country}
                onChange={e => {
                  const nextCountry = e.target.value;
                  const nextCurrency = defaultCurrencyForCountry(nextCountry);
                  setCountry(nextCountry);
                  setCurrency(nextCurrency);
                  setPurchaseExchangeRate(defaultPurchaseRateForCurrency(nextCurrency));
                }}
                className="p-3 estate-input rounded-lg text-sm font-medium"
              >
                <option value="USA">USA</option>
                <option value="Israel">Israel</option>
                <option value="Germany">Germany</option>
              </select>
              <select value={type} onChange={e => setType(e.target.value as PropertyType)} className="p-3 estate-input rounded-lg text-sm font-medium">
                <option value="Residential">Residential</option><option value="Commercial">Commercial</option><option value="Shop">Shop</option>
              </select>
            </div>
          </div>
        </section>

        {/* OWNERSHIP & PARTNERS */}
        <section className="estate-panel p-5 rounded-lg space-y-4">
          <div className="flex justify-between items-center border-b border-[#e6ddcf] pb-2">
            <h3 className="font-black text-[10px] text-estate-muted uppercase flex items-center gap-2"><Users size={14} /> {t('partners', lang)}</h3>
            <button onClick={addPartner} className="text-estate-navy text-[10px] font-black uppercase bg-[#eef0ed] px-2 py-1 rounded-md">+ Add Partner</button>
          </div>
          
          <div className="space-y-3">
             {/* My Share */}
             <div className="flex items-center gap-3 p-3 bg-[#f6f0e4] rounded-lg border border-[#dcc8a5]">
                <div className="w-8 h-8 bg-estate-navy text-[#fbf3df] rounded-lg flex items-center justify-center font-black text-xs">ME</div>
                <div className="flex-1">
                   <p className="text-[10px] font-black text-brand-700 uppercase">My Effective Share</p>
                   {holdingCompany && <p className="text-[8px] text-estate-muted font-bold">Via {holdingCompany}</p>}
                </div>
                <div className="relative w-24">
                  <input 
                    type="number" 
                    value={myPercentage} 
                    onChange={e => setMyPercentage(parseFloat(e.target.value) || 0)}
                    className="w-full bg-estate-panel p-2 rounded-md border border-[#dcc8a5] text-sm font-black text-center"
                  />
                  <span className="absolute right-2 top-2 text-[10px] font-black text-brand-600">%</span>
                </div>
             </div>

             {/* Partner list */}
             {partners.map((p, idx) => (
                <div key={idx} className="flex items-center gap-2 p-3 bg-[#fbf8f1] rounded-lg border border-[#e6ddcf]">
                  <input 
                    placeholder="Partner Name" 
                    value={p.name} 
                    onChange={e => setPartners(partners.map((item, i) => i === idx ? {...item, name: e.target.value} : item))}
                    className="flex-1 bg-estate-panel p-2 rounded-md border border-[#e6ddcf] text-xs font-medium"
                  />
                  <div className="relative w-20">
                    <input 
                      type="number" 
                      value={p.percentage || ''} 
                      onChange={e => setPartners(partners.map((item, i) => i === idx ? {...item, percentage: parseFloat(e.target.value) || 0} : item))}
                      className="w-full bg-estate-panel p-2 rounded-md border border-[#e6ddcf] text-xs font-bold text-center"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-[#b6aa99] font-bold">%</span>
                  </div>
                  <button onClick={() => removePartner(idx)} className="text-red-400 p-1 active:scale-90 transition-transform"><Trash2 size={14} /></button>
                </div>
              ))}
          </div>
        </section>

        {/* FINANCIALS */}
        <section className="estate-panel p-5 rounded-lg space-y-4">
          <h3 className="font-black text-[10px] text-estate-muted uppercase border-b border-[#e6ddcf] pb-2 flex items-center gap-2"><Landmark size={14} /> {t('financials', lang)}</h3>
          <div>
            <label className="text-[9px] font-black text-estate-muted uppercase mb-1 block">{lang === 'he' ? 'מטבע מקומי' : 'Local Currency'}</label>
            <select
              value={currency}
              onChange={(e) => {
                const nextCurrency = e.target.value as CurrencyCode;
                setCurrency(nextCurrency);
                setPurchaseExchangeRate(defaultPurchaseRateForCurrency(nextCurrency));
              }}
              className="w-full p-3 estate-input rounded-lg text-sm font-bold"
            >
              <option value="NIS">₪ NIS</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[9px] font-black text-estate-muted uppercase mb-1 block">{lang === 'he' ? 'מחיר קנייה' : 'Purchase Price'} ({currency})</label>
              <input
                type="number"
                value={purchasePrice}
                onChange={e => setPurchasePrice(e.target.value)}
                aria-label={lang === 'he' ? 'מחיר קנייה' : 'Purchase Price'}
                className="w-full p-3 estate-input rounded-lg text-sm font-bold"
              />
            </div>
            <div>
              <label className="text-[9px] font-black text-estate-muted uppercase mb-1 block">{lang === 'he' ? 'שווי נוכחי' : 'Current Value'} ({currency})</label>
              <input
                type="number"
                value={marketValue}
                onChange={e => setMarketValue(e.target.value)}
                aria-label={lang === 'he' ? 'שווי נוכחי' : 'Current Value'}
                className="w-full p-3 estate-input rounded-lg text-sm font-bold"
              />
              <p className="mt-1 text-[9px] font-bold text-estate-muted">
                {lang === 'he' ? 'אם ריק, מחיר הקנייה ישמש כשווי הנכס.' : 'If empty, purchase price is used as the asset value.'}
              </p>
            </div>
          </div>
          <div>
            <label className="text-[9px] font-black text-estate-muted uppercase mb-1 block">
              {lang === 'he' ? 'שער רכישה' : 'Purchase FX Rate'} ({lang === 'he' ? `ש"ח לכל ${currency}` : `NIS per ${currency}`})
            </label>
            <input
              type="number"
              step="0.0001"
              value={purchaseExchangeRate}
              onChange={e => setPurchaseExchangeRate(e.target.value)}
              aria-label={lang === 'he' ? 'שער רכישה' : 'Purchase FX Rate'}
              className="w-full p-3 estate-input rounded-lg text-sm font-bold"
              placeholder={currency === 'NIS' ? '1' : `Current rate: ${currencyService.getRates()[currency]}`}
            />
          </div>
          <div className="bg-estate-navy text-[#fbf3df] border border-estate-navy rounded-lg p-4 shadow-lg shadow-estate-navy/10">
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <label className="text-[9px] font-black text-brand-100 uppercase mb-1 block">
                  {lang === 'he' ? 'מחיר קנייה בשקלים ביום הרכישה' : 'Purchase Price in NIS at Purchase Date'}
                </label>
                <p className="text-[10px] font-bold text-[#fbf3df]/70">
                  {lang === 'he'
                    ? 'מחושב אוטומטית: מחיר במטבע מקומי × שער רכישה.'
                    : 'Calculated automatically: local price × purchase FX rate.'}
                </p>
              </div>
              <p className="text-xl font-black text-[#fbf3df]">
                {historicalValueFromRate ? currencyService.format(historicalValueFromRate, 'NIS') : currencyService.format(0, 'NIS')}
              </p>
            </div>
            <label className="sr-only">
              {lang === 'he' ? 'מחיר קנייה בשקלים ביום הרכישה' : 'Purchase Price in NIS at Purchase Date'}
            </label>
            <input
              type="number"
              value={historicalValueFromRate ? Math.round(historicalValueFromRate).toString() : ''}
              readOnly
              aria-label={lang === 'he' ? 'מחיר קנייה בשקלים מחושב' : 'Calculated purchase price in NIS'}
              className="w-full p-3 bg-white/10 rounded-lg border border-white/15 text-sm font-bold text-[#fbf3df]"
              placeholder={lang === 'he' ? 'יחושב אוטומטית לפי מחיר ושער רכישה' : 'Calculated from purchase price and FX rate'}
            />
            {currency !== 'NIS' && purchasePrice && historicalValueFromRate && (
              <p className={`mt-3 text-[10px] font-bold ${purchaseFxDelta < 0 ? 'text-red-200' : 'text-brand-100'}`}>
                {lang === 'he' ? 'השפעת שער מט"ח לפי השערים של היום: ' : 'FX impact today vs purchase NIS basis: '}
                {currencyService.format(purchaseFxDelta, 'NIS')} ({formattedPurchaseFxRateChangePct})
              </p>
            )}
            {currency !== 'NIS' && historicalValueFromRate && (
              <p className="mt-1 text-[10px] font-bold text-[#fbf3df]/65">
                {lang === 'he' ? 'שער רכישה מול שער נוכחי: ' : 'Purchase rate vs current rate: '}
                {effectivePurchaseExchangeRate?.toFixed(4)} → {currentExchangeRate.toFixed(4)}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 pt-2">
             <div>
               <label className="text-[9px] font-black text-estate-muted uppercase mb-1 block">{t('bank_name', lang)}</label>
               <input value={bankName} onChange={e => setBankName(e.target.value)} className="w-full p-3 estate-input rounded-lg text-sm font-medium" placeholder="Bank Name" />
             </div>
             <div>
               <label className="text-[9px] font-black text-estate-muted uppercase mb-1 block">{t('loan_balance', lang)}</label>
               <input type="number" value={loanBalance} onChange={e => setLoanBalance(e.target.value)} className="w-full p-3 estate-input rounded-lg text-sm font-bold" />
             </div>
          </div>
        </section>

        {/* LEASE / UNITS */}
        <section className="estate-panel p-5 rounded-lg space-y-4">
            <div className="flex justify-between items-center border-b border-[#e6ddcf] pb-2">
              <h3 className="font-black text-[10px] text-estate-muted uppercase flex items-center gap-2"><Layers size={14} /> {t('lease_info', lang)}</h3>
              {type !== 'Residential' && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <span className="text-[9px] font-black text-brand-700 uppercase">Multi-Unit?</span>
                  <input type="checkbox" checked={isSplit} onChange={e => setIsSplit(e.target.checked)} className="w-4 h-4 accent-brand-600" />
                </label>
              )}
            </div>
            {!isSplit ? (
              <div className="space-y-3">
                 <input value={lease.tenantName} onChange={e => setLease({...lease, tenantName: e.target.value})} placeholder={t('tenant', lang)} className="w-full p-3 estate-input rounded-lg text-sm font-medium" />
                 <div className="grid grid-cols-2 gap-4">
                    <input type="number" value={lease.monthlyRent || ''} onChange={e => setLease({...lease, monthlyRent: parseFloat(e.target.value) || 0})} placeholder={t('monthly_rent', lang)} className="p-3 estate-input rounded-lg text-sm font-bold" />
                    <input type="date" value={lease.expirationDate.split('T')[0]} onChange={e => setLease({...lease, expirationDate: new Date(e.target.value).toISOString()})} className="p-3 estate-input rounded-lg text-xs font-bold" />
                 </div>
              </div>
            ) : (
              <div className="space-y-4">
                {units.map((unit, idx) => (
                  <div key={unit.id} className="p-4 bg-[#fbf8f1] rounded-lg border border-[#e6ddcf] space-y-3 shadow-sm">
                     <div className="flex justify-between items-center">
                        <input value={unit.name} onChange={e => setUnits(units.map(u => u.id === unit.id ? {...u, name: e.target.value} : u))} className="bg-transparent font-black text-xs outline-none text-estate-ink" placeholder="Unit Name" />
                        <button onClick={() => setUnits(units.filter(u => u.id !== unit.id))} className="text-red-400 p-1 hover:bg-red-50 rounded"><Trash2 size={14} /></button>
                     </div>
                     <div className="grid grid-cols-2 gap-3">
                        <input value={unit.lease?.tenantName || ''} onChange={e => setUnits(units.map(u => u.id === unit.id ? {...u, lease: {...u.lease!, tenantName: e.target.value}} : u))} placeholder="Tenant" className="p-2.5 bg-estate-panel rounded-md border border-[#e6ddcf] text-[10px] font-medium" />
                        <input type="number" value={unit.lease?.monthlyRent || ''} onChange={e => setUnits(units.map(u => u.id === unit.id ? {...u, lease: {...u.lease!, monthlyRent: parseFloat(e.target.value) || 0}} : u))} placeholder="Rent" className="p-2.5 bg-estate-panel rounded-md border border-[#e6ddcf] text-[10px] font-bold" />
                     </div>
                  </div>
                ))}
                <button onClick={() => setUnits([...units, {id: Date.now().toString(), name: `Unit ${units.length + 1}`, lease: {tenantName: '', monthlyRent: 0, expirationDate: new Date().toISOString()}}])} className="w-full py-4 border-2 border-dashed border-[#dcc8a5] rounded-lg text-[10px] font-black text-estate-muted uppercase hover:border-brand-200 hover:text-brand-600 transition-colors">+ Add New Unit</button>
              </div>
            )}
        </section>
      </div>
    </div>
  );
};
