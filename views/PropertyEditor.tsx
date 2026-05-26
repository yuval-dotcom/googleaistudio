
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

export const PropertyEditor: React.FC<PropertyEditorProps> = ({ property, onSave, onCancel, lang, service }) => {
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('USA');
  const [type, setType] = useState<PropertyType>('Residential');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [purchasePriceNIS, setPurchasePriceNIS] = useState('');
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
      setPurchasePriceNIS(property.purchasePriceNIS?.toString() || '');
      setPurchaseExchangeRate(property.purchaseExchangeRate?.toString() || '');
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

    const purchasePriceValue = parseFloat(purchasePrice) || 0;
    const purchasePriceNISValue = parseFloat(purchasePriceNIS);
    const purchaseExchangeRateValue = parseFloat(purchaseExchangeRate);
    const inferredExchangeRate =
      purchasePriceValue > 0 && Number.isFinite(purchasePriceNISValue)
        ? purchasePriceNISValue / purchasePriceValue
        : undefined;
    const effectivePurchaseExchangeRate = Number.isFinite(purchaseExchangeRateValue)
      ? purchaseExchangeRateValue
      : currency === 'NIS'
        ? 1
        : inferredExchangeRate;
    const payload: Omit<Property, 'id'> = {
      userId: 'user1',
      address, country, type, currency,
      purchasePrice: purchasePriceValue,
      purchasePriceNIS: Number.isFinite(purchasePriceNISValue)
        ? purchasePriceNISValue
        : currency === 'NIS'
          ? purchasePriceValue
          : undefined,
      purchaseExchangeRate: effectivePurchaseExchangeRate,
      marketValue: parseFloat(marketValue) || 0,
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
  const purchasePriceNISValue = parseFloat(purchasePriceNIS);
  const purchaseExchangeRateValue = parseFloat(purchaseExchangeRate);
  const currentPurchaseValueNIS = currencyService.convert(purchasePriceValue, currency, 'NIS');
  const historicalValueFromRate =
    purchasePriceValue > 0 && Number.isFinite(purchaseExchangeRateValue)
      ? purchasePriceValue * purchaseExchangeRateValue
      : undefined;
  const purchaseNISBasis = Number.isFinite(purchasePriceNISValue)
    ? purchasePriceNISValue
    : historicalValueFromRate;
  const purchaseFxDelta = purchaseNISBasis ? currentPurchaseValueNIS - purchaseNISBasis : 0;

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
    <div className="h-full flex flex-col bg-[#f4eadb]">
      <div className="bg-[#16110d] text-[#fff8ec] p-4 pt-[calc(1rem+env(safe-area-inset-top))] border-b border-[#5d4527] sticky top-0 z-10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button onClick={onCancel} className="p-2 -ml-2 text-[#d8bc83] hover:bg-[#241c14] rounded-full"><ArrowLeft size={20} /></button>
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
          <button onClick={handleSave} disabled={isSaving || isDeleting} className="bg-[#b88a44] text-[#16110d] px-6 py-2 rounded-full text-sm font-black flex items-center gap-2 shadow-sm active:scale-95 disabled:opacity-50">
          {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          <span>{t('save', lang)}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-6 no-scrollbar">
        {errors.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex gap-3"><AlertTriangle className="text-red-500 shrink-0" size={20} /><div className="text-xs text-red-600 font-bold">{errors.join(', ')}</div></div>
        )}

        {/* BASIC INFO */}
        <section className="bg-[#fffaf3] p-5 rounded-[24px] shadow-sm border border-[#dfcbb0] space-y-4">
          <h3 className="font-black text-[10px] text-stone-500 uppercase tracking-widest border-b border-[#eadfce] pb-2">General Info</h3>
          <div className="space-y-3">
            <input value={address} onChange={e => setAddress(e.target.value)} className="w-full p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-medium" placeholder={t('address', lang)} />
            
            <div className="flex flex-col gap-2">
               <label className="text-[9px] font-black text-stone-500 uppercase tracking-widest">{t('holding_company', lang)}</label>
               <div className="flex items-center gap-2 bg-[#f8f1e8] p-1 rounded-lg border border-[#eadfce]">
                  <Briefcase size={16} className="text-stone-400 ml-2" />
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
                  setPurchaseExchangeRate(nextCurrency === 'NIS' ? '1' : '');
                }}
                className="p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-medium"
              >
                <option value="USA">USA</option>
                <option value="Israel">Israel</option>
                <option value="Germany">Germany</option>
              </select>
              <select value={type} onChange={e => setType(e.target.value as PropertyType)} className="p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-medium">
                <option value="Residential">Residential</option><option value="Commercial">Commercial</option><option value="Shop">Shop</option>
              </select>
            </div>
          </div>
        </section>

        {/* OWNERSHIP & PARTNERS */}
        <section className="bg-[#fffaf3] p-5 rounded-[24px] shadow-sm border border-[#dfcbb0] space-y-4">
          <div className="flex justify-between items-center border-b border-[#eadfce] pb-2">
            <h3 className="font-black text-[10px] text-stone-500 uppercase tracking-widest flex items-center gap-2"><Users size={14} /> {t('partners', lang)}</h3>
            <button onClick={addPartner} className="text-brand-600 text-[10px] font-black uppercase tracking-widest bg-brand-50 px-2 py-1 rounded-md">+ Add Partner</button>
          </div>
          
          <div className="space-y-3">
             {/* My Share */}
             <div className="flex items-center gap-3 p-3 bg-brand-50 rounded-lg border border-brand-100">
                <div className="w-8 h-8 bg-brand-600 text-white rounded-lg flex items-center justify-center font-black text-xs">ME</div>
                <div className="flex-1">
                   <p className="text-[10px] font-black text-brand-700 uppercase tracking-widest">My Effective Share</p>
                   {holdingCompany && <p className="text-[8px] text-brand-400 font-bold">Via {holdingCompany}</p>}
                </div>
                <div className="relative w-24">
                  <input 
                    type="number" 
                    value={myPercentage} 
                    onChange={e => setMyPercentage(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white p-2 rounded-md border border-brand-200 text-sm font-black text-center"
                  />
                  <span className="absolute right-2 top-2 text-[10px] font-black text-brand-300">%</span>
                </div>
             </div>

             {/* Partner list */}
             {partners.map((p, idx) => (
                <div key={idx} className="flex items-center gap-2 p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce]">
                  <input 
                    placeholder="Partner Name" 
                    value={p.name} 
                    onChange={e => setPartners(partners.map((item, i) => i === idx ? {...item, name: e.target.value} : item))}
                    className="flex-1 bg-[#fffaf3] p-2 rounded-md border border-[#eadfce] text-xs font-medium"
                  />
                  <div className="relative w-20">
                    <input 
                      type="number" 
                      value={p.percentage || ''} 
                      onChange={e => setPartners(partners.map((item, i) => i === idx ? {...item, percentage: parseFloat(e.target.value) || 0} : item))}
                      className="w-full bg-[#fffaf3] p-2 rounded-md border border-[#eadfce] text-xs font-bold text-center"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-gray-300 font-bold">%</span>
                  </div>
                  <button onClick={() => removePartner(idx)} className="text-red-400 p-1 active:scale-90 transition-transform"><Trash2 size={14} /></button>
                </div>
              ))}
          </div>
        </section>

        {/* FINANCIALS */}
        <section className="bg-[#fffaf3] p-5 rounded-[24px] shadow-sm border border-[#dfcbb0] space-y-4">
          <h3 className="font-black text-[10px] text-stone-500 uppercase tracking-widest border-b border-[#eadfce] pb-2 flex items-center gap-2"><Landmark size={14} /> {t('financials', lang)}</h3>
          <div>
            <label className="text-[9px] font-black text-stone-500 uppercase mb-1 block">{lang === 'he' ? 'מטבע מקומי' : 'Local Currency'}</label>
            <select
              value={currency}
              onChange={(e) => {
                const nextCurrency = e.target.value as CurrencyCode;
                setCurrency(nextCurrency);
                setPurchaseExchangeRate(nextCurrency === 'NIS' ? '1' : '');
              }}
              className="w-full p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-bold"
            >
              <option value="NIS">₪ NIS</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[9px] font-black text-stone-500 uppercase mb-1 block">{lang === 'he' ? 'מחיר קנייה' : 'Purchase Price'} ({currency})</label>
              <input type="number" value={purchasePrice} onChange={e => setPurchasePrice(e.target.value)} className="w-full p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-bold" />
            </div>
            <div>
              <label className="text-[9px] font-black text-stone-500 uppercase mb-1 block">{lang === 'he' ? 'שווי נוכחי' : 'Current Value'} ({currency})</label>
              <input type="number" value={marketValue} onChange={e => setMarketValue(e.target.value)} className="w-full p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-bold" />
            </div>
          </div>
          <div>
            <label className="text-[9px] font-black text-stone-500 uppercase mb-1 block">
              {lang === 'he' ? 'שער רכישה' : 'Purchase FX Rate'} ({lang === 'he' ? `ש"ח לכל ${currency}` : `NIS per ${currency}`})
            </label>
            <input
              type="number"
              step="0.0001"
              value={purchaseExchangeRate}
              onChange={e => setPurchaseExchangeRate(e.target.value)}
              className="w-full p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-bold"
              placeholder={currency === 'NIS' ? '1' : `Current rate: ${currencyService.getRates()[currency]}`}
            />
          </div>
          <div className="bg-[#fff2dc] border border-[#e3c9a7] rounded-xl p-3">
            <label className="text-[9px] font-black text-brand-700 uppercase mb-1 block">
              {lang === 'he' ? 'מחיר קנייה בשקלים ביום הרכישה' : 'Purchase Price in NIS at Purchase Date'}
            </label>
            <input
              type="number"
              value={purchasePriceNIS}
              onChange={e => setPurchasePriceNIS(e.target.value)}
              className="w-full p-3 bg-[#fffaf3] rounded-lg border border-[#e3c9a7] text-sm font-bold"
              placeholder="Example: 850000"
            />
            {currency !== 'NIS' && purchasePrice && purchasePriceNIS && (
              <p className={`mt-2 text-[10px] font-bold ${purchaseFxDelta < 0 ? 'text-red-600' : 'text-brand-700'}`}>
                {lang === 'he' ? 'השפעת שער מט"ח לפי השערים של היום: ' : 'FX impact today vs purchase NIS basis: '}
                {currencyService.format(purchaseFxDelta, 'NIS')}
              </p>
            )}
            {currency !== 'NIS' && historicalValueFromRate && (
              <p className="mt-1 text-[10px] font-bold text-stone-500">
                {lang === 'he' ? 'בסיס שקלי לפי שער הרכישה: ' : 'NIS basis from purchase rate: '}
                {currencyService.format(historicalValueFromRate, 'NIS')}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 pt-2">
             <div>
               <label className="text-[9px] font-black text-stone-500 uppercase mb-1 block">{t('bank_name', lang)}</label>
               <input value={bankName} onChange={e => setBankName(e.target.value)} className="w-full p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-medium" placeholder="Bank Name" />
             </div>
             <div>
               <label className="text-[9px] font-black text-stone-500 uppercase mb-1 block">{t('loan_balance', lang)}</label>
               <input type="number" value={loanBalance} onChange={e => setLoanBalance(e.target.value)} className="w-full p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-bold" />
             </div>
          </div>
        </section>

        {/* LEASE / UNITS */}
        <section className="bg-[#fffaf3] p-5 rounded-[24px] shadow-sm border border-[#dfcbb0] space-y-4">
            <div className="flex justify-between items-center border-b border-[#eadfce] pb-2">
              <h3 className="font-black text-[10px] text-stone-500 uppercase tracking-widest flex items-center gap-2"><Layers size={14} /> {t('lease_info', lang)}</h3>
              {type !== 'Residential' && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <span className="text-[9px] font-black text-brand-600 uppercase tracking-widest">Multi-Unit?</span>
                  <input type="checkbox" checked={isSplit} onChange={e => setIsSplit(e.target.checked)} className="w-4 h-4 accent-brand-600" />
                </label>
              )}
            </div>
            {!isSplit ? (
              <div className="space-y-3">
                 <input value={lease.tenantName} onChange={e => setLease({...lease, tenantName: e.target.value})} placeholder={t('tenant', lang)} className="w-full p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-medium" />
                 <div className="grid grid-cols-2 gap-4">
                    <input type="number" value={lease.monthlyRent || ''} onChange={e => setLease({...lease, monthlyRent: parseFloat(e.target.value) || 0})} placeholder={t('monthly_rent', lang)} className="p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-sm font-bold" />
                    <input type="date" value={lease.expirationDate.split('T')[0]} onChange={e => setLease({...lease, expirationDate: new Date(e.target.value).toISOString()})} className="p-3 bg-[#f8f1e8] rounded-lg border border-[#eadfce] text-xs font-bold" />
                 </div>
              </div>
            ) : (
              <div className="space-y-4">
                {units.map((unit, idx) => (
                  <div key={unit.id} className="p-4 bg-[#f8f1e8] rounded-xl border border-[#eadfce] space-y-3 shadow-sm">
                     <div className="flex justify-between items-center">
                        <input value={unit.name} onChange={e => setUnits(units.map(u => u.id === unit.id ? {...u, name: e.target.value} : u))} className="bg-transparent font-black text-xs outline-none text-gray-800" placeholder="Unit Name" />
                        <button onClick={() => setUnits(units.filter(u => u.id !== unit.id))} className="text-red-400 p-1 hover:bg-red-50 rounded"><Trash2 size={14} /></button>
                     </div>
                     <div className="grid grid-cols-2 gap-3">
                        <input value={unit.lease?.tenantName || ''} onChange={e => setUnits(units.map(u => u.id === unit.id ? {...u, lease: {...u.lease!, tenantName: e.target.value}} : u))} placeholder="Tenant" className="p-2.5 bg-[#fffaf3] rounded-md border border-[#eadfce] text-[10px] font-medium" />
                        <input type="number" value={unit.lease?.monthlyRent || ''} onChange={e => setUnits(units.map(u => u.id === unit.id ? {...u, lease: {...u.lease!, monthlyRent: parseFloat(e.target.value) || 0}} : u))} placeholder="Rent" className="p-2.5 bg-[#fffaf3] rounded-md border border-[#eadfce] text-[10px] font-bold" />
                     </div>
                  </div>
                ))}
                <button onClick={() => setUnits([...units, {id: Date.now().toString(), name: `Unit ${units.length + 1}`, lease: {tenantName: '', monthlyRent: 0, expirationDate: new Date().toISOString()}}])} className="w-full py-4 border-2 border-dashed border-[#e3c9a7] rounded-xl text-[10px] font-black text-stone-500 uppercase tracking-widest hover:border-brand-200 hover:text-brand-500 transition-colors">+ Add New Unit</button>
              </div>
            )}
        </section>
      </div>
    </div>
  );
};
