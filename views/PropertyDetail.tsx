
import React, { useState, useRef, useEffect } from 'react';
import { Property, Language, Transaction, PropertyDocument, PropertyUnit } from '../types';
import { currencyService } from '../services/currencyService';
import { ArrowLeft, ArrowUpRight, ArrowDownRight, FileText, Loader2, ExternalLink, Trash2, X, Upload, Pencil, AlertCircle, Layers, User, CreditCard, History, Users, Plus } from 'lucide-react';
import { t, translateCategory, translateCountry, translatePropertyType } from '../services/translationService';
import { Card } from '../components/Card';

interface PropertyDetailProps {
  property: Property;
  onBack: () => void;
  lang: Language;
  onEdit?: () => void;
  onUpdate?: (updatedProperty: Property) => void; 
  service: any;
}

type Tab = 'overview' | 'financials' | 'partners' | 'docs' | 'transactions';

export const PropertyDetail: React.FC<PropertyDetailProps> = ({ property, onBack, lang, onEdit, onUpdate, service }) => {
  const rtl = lang === 'he';
  const dateLocale = lang === 'he' ? 'he-IL' : 'en-US';
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [isUploading, setIsUploading] = useState(false);
  const [localProperty, setLocalProperty] = useState<Property>(property);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoadingTxs, setIsLoadingTxs] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingUrls, setLoadingUrls] = useState<Record<string, boolean>>({});
  const [addUnitOpen, setAddUnitOpen] = useState(false);
  const [addPartnerOpen, setAddPartnerOpen] = useState(false);
  const [addLoanOpen, setAddLoanOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshProperty = async () => {
    if (typeof service.getAsset === 'function') {
      try {
        const updated = await service.getAsset(property.id);
        setLocalProperty(updated);
        if (onUpdate) onUpdate(updated);
      } catch (e) {
        console.error('Refresh failed', e);
      }
    }
  };

  useEffect(() => { 
    setLocalProperty(property); 
    if (activeTab === 'transactions') {
      fetchTransactions();
    }
    if (activeTab === 'docs') {
      refreshSignedUrls();
    }
  }, [property, activeTab]);

  const refreshSignedUrls = async () => {
    const docs = localProperty.documents || [];
    if (docs.length === 0) return;

    docs.forEach(async (doc) => {
      if (!doc.path || signedUrls[doc.id]) return;
      
      setLoadingUrls(prev => ({ ...prev, [doc.id]: true }));
      try {
        const url = await service.getSignedUrl(doc.path);
        setSignedUrls(prev => ({ ...prev, [doc.id]: url }));
      } catch (e) {
        console.error(`Failed to sign URL for ${doc.name}`, e);
      } finally {
        setLoadingUrls(prev => ({ ...prev, [doc.id]: false }));
      }
    });
  };

  const fetchTransactions = async () => {
    setIsLoadingTxs(true);
    try {
      const all = await service.getTransactions();
      const filtered = all.filter((tx: Transaction) => tx.propertyId === property.id);
      setTransactions(filtered);
    } catch (e) {
      console.error("Failed to fetch transactions", e);
    } finally {
      setIsLoadingTxs(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setDocError(null);
    try {
      const newDoc = await service.uploadFile(file, property.id);
      
      // Immediately get a signed URL for the new file
      if (newDoc.path) {
        const url = await service.getSignedUrl(newDoc.path);
        setSignedUrls(prev => ({ ...prev, [newDoc.id]: url }));
      }

      const updatedDocs = [...(localProperty.documents || []), newDoc];
      const updatedProperty = { ...localProperty, documents: updatedDocs };
      
      await service.updateProperty(updatedProperty);
      setLocalProperty(updatedProperty);
      if (onUpdate) onUpdate(updatedProperty);
    } catch (err: any) {
      setDocError(err.message || t('failed_to_save', lang));
    } finally {
      setIsUploading(false);
    }
  };

  const deleteDoc = async (doc: PropertyDocument) => {
    setDeletingId(doc.id);
    try {
      await service.deleteStorageFile(doc);
      const updatedDocs = (localProperty.documents || []).filter(d => d.id !== doc.id);
      const updatedProperty = { ...localProperty, documents: updatedDocs };
      await service.updateProperty(updatedProperty);
      setLocalProperty(updatedProperty);
      if (onUpdate) onUpdate(updatedProperty);
    } catch (e) {
      console.error("Delete failed", e);
    } finally {
      setDeletingId(null);
    }
  };

  const totalMonthlyRent = localProperty.units && localProperty.units.length > 0
    ? localProperty.units.reduce((sum, u) => sum + (u.lease?.monthlyRent || 0), 0)
    : (localProperty.lease?.monthlyRent || 0);
  const assetValue = localProperty.marketValue > 0 ? localProperty.marketValue : localProperty.purchasePrice;

  const renderContent = () => {
    switch (activeTab) {
      case 'overview':
        return (
          <div className="space-y-4 animate-fade-in">
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-gray-800">{localProperty.units && localProperty.units.length > 0 ? t('units_tenants', lang) : t('lease_info', lang)}</h3>
                <div className="text-end">
                   <p className="font-bold text-brand-600 leading-none">{currencyService.format(totalMonthlyRent, localProperty.currency)}</p>
                   <p className="text-[9px] text-gray-400 uppercase font-black">{t('total_rent', lang)}</p>
                </div>
              </div>

              {addUnitOpen && (
                <AddUnitForm
                  onSave={async (desc, size) => {
                    setSaving(true); setSaveError(null);
                    try {
                      await service.addUnit(property.id, { description: desc, sizeSqm: size ? Number(size) : undefined });
                      await refreshProperty();
                      setAddUnitOpen(false);
                    } catch (e: any) {
                      setSaveError(e.message || t('failed', lang));
                    } finally {
                      setSaving(false);
                    }
                  }}
                  onCancel={() => { setAddUnitOpen(false); setSaveError(null); }}
                  saving={saving}
                  error={saveError}
                  currency={localProperty.currency}
                  lang={lang}
                />
              )}
              {localProperty.units && localProperty.units.length > 0 ? (
                <div className="space-y-3">
                  {localProperty.units.map((unit) => (
                    <div key={unit.id} className="p-3 bg-gray-50 rounded-lg border border-gray-100 flex justify-between items-center">
                       <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-brand-600 shadow-sm border border-gray-100">
                             <Layers size={16} />
                          </div>
                          <div>
                             <p className="text-xs font-bold text-gray-900">{unit.name}</p>
                             <div className="flex items-center gap-1 text-[10px] text-gray-500">
                                <User size={10} /> {unit.lease?.tenantName || t('vacant', lang)}
                             </div>
                          </div>
                       </div>
                       <div className="text-end">
                          <p className="text-xs font-bold text-gray-800">{currencyService.format(unit.lease?.monthlyRent || 0, localProperty.currency)}</p>
                          <p className="text-[9px] text-gray-400">{unit.lease ? new Date(unit.lease.expirationDate).toLocaleDateString(dateLocale) : '-'}</p>
                       </div>
                    </div>
                  ))}
                </div>
              ) : localProperty.lease ? (
                <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                   <div>
                     <p className="text-sm font-semibold">{localProperty.lease.tenantName}</p>
                     <p className="text-xs text-gray-500">{t('expires', lang)}: {new Date(localProperty.lease.expirationDate).toLocaleDateString(dateLocale)}</p>
                   </div>
                   <div className="text-end">
                     <p className="text-sm font-bold text-gray-800">{currencyService.format(localProperty.lease.monthlyRent, localProperty.currency)}</p>
                     <p className="text-[10px] text-gray-400">{t('monthly', lang)}</p>
                   </div>
                </div>
              ) : !addUnitOpen && (
                <p className="text-gray-400 text-sm italic">{t('no_lease_active', lang)}</p>
              )}
              {!addUnitOpen && typeof service.addUnit === 'function' && (
                <button
                  onClick={() => setAddUnitOpen(true)}
                  className="w-full mt-3 py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-gray-500 text-sm font-bold flex items-center justify-center gap-2 hover:border-brand-300 hover:text-brand-600 transition-colors"
                >
                  <Plus size={16} /> {t('add_unit', lang)}
                </button>
              )}
            </div>

            <Card className="p-4">
              <h3 className="font-bold text-gray-800 mb-2">{t('address', lang)}</h3>
              <p className="text-gray-600 text-sm">{localProperty.address}, {translateCountry(localProperty.country, lang)}</p>
              <div className="mt-2 inline-block px-2 py-1 bg-gray-100 rounded text-[10px] font-bold text-gray-500 uppercase tracking-wide">
                {translatePropertyType(localProperty.type, lang)}
              </div>
            </Card>
          </div>
        );

      case 'financials':
        return (
          <div className="space-y-4 animate-fade-in">
            {addLoanOpen && typeof service.addLoan === 'function' && (
              <AddLoanForm
                onSave={async (payload) => {
                  setSaving(true); setSaveError(null);
                  try {
                    await service.addLoan(property.id, payload);
                    await refreshProperty();
                    setAddLoanOpen(false);
                  } catch (e: any) {
                    setSaveError(e.message || t('failed', lang));
                  } finally {
                    setSaving(false);
                  }
                }}
                onCancel={() => { setAddLoanOpen(false); setSaveError(null); }}
                saving={saving}
                error={saveError}
                currency={localProperty.currency}
                lang={lang}
              />
            )}
            <Card className="!bg-estate-navy !text-[#fbf3df] !border-estate-navy">
              <p className="text-[10px] font-black uppercase opacity-70 mb-1">{t('estimated_cap_rate', lang)}</p>
              <div className="flex items-end gap-2">
                <span className="text-4xl font-black">
                  {assetValue > 0 ? ((totalMonthlyRent * 12 / assetValue) * 100).toFixed(1) : '0.0'}%
                </span>
                <ArrowUpRight size={20} className="mb-1" />
              </div>
            </Card>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                <p className="text-[10px] font-black text-gray-400 uppercase mb-1">{t('monthly_mortgage', lang)}</p>
                <p className="text-lg font-bold text-red-600">{currencyService.format(localProperty.monthlyMortgage || 0, localProperty.currency)}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                <p className="text-[10px] font-black text-gray-400 uppercase mb-1">{t('loan_balance', lang)}</p>
                <p className="text-lg font-bold text-gray-800">{currencyService.format(localProperty.loanBalance || 0, localProperty.currency)}</p>
              </div>
            </div>
            {!addLoanOpen && typeof service.addLoan === 'function' && (
              <button
                onClick={() => setAddLoanOpen(true)}
                className="w-full py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-gray-500 text-sm font-bold flex items-center justify-center gap-2 hover:border-brand-300 hover:text-brand-600 transition-colors"
              >
                <Plus size={16} /> {t('add_loan', lang)}
              </button>
            )}
          </div>
        );

      case 'partners':
        return (
          <div className="space-y-4 animate-fade-in">
             <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Users size={16} /> {t('ownership_structure', lang)}</h3>
                {addPartnerOpen && typeof service.addOwnership === 'function' && (
                  <AddPartnerForm
                    onSave={async (entityName, percentage) => {
                      setSaving(true); setSaveError(null);
                      try {
                        await service.addOwnership(property.id, { entityName, percentage });
                        await refreshProperty();
                        setAddPartnerOpen(false);
                      } catch (e: any) {
                        setSaveError(e.message || t('failed', lang));
                      } finally {
                        setSaving(false);
                      }
                    }}
                    onCancel={() => { setAddPartnerOpen(false); setSaveError(null); }}
                    saving={saving}
                    error={saveError}
                    lang={lang}
                  />
                )}
                <div className="space-y-3">
                  {(localProperty.partners || [{uid: 'me', name: t('me_sole_owner', lang), percentage: 100, hasAccess: true}]).map((p, i) => (
                    <div key={p.uid || i} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                       <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center border border-gray-200 text-gray-400">
                             <User size={16} />
                          </div>
                          <span className="text-sm font-bold text-gray-700">{p.name}</span>
                       </div>
                       <span className="text-sm font-black text-brand-600">{p.percentage}%</span>
                    </div>
                  ))}
                </div>
                {!addPartnerOpen && typeof service.addOwnership === 'function' && (
                  <button
                    onClick={() => setAddPartnerOpen(true)}
                    className="w-full mt-3 py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-gray-500 text-sm font-bold flex items-center justify-center gap-2 hover:border-brand-300 hover:text-brand-600 transition-colors"
                  >
                    <Plus size={16} /> {t('add_partner', lang)}
                  </button>
                )}
             </div>
          </div>
        );

      case 'docs':
        return (
          <div className="space-y-4 animate-fade-in">
            <div className="flex justify-between items-center mb-2">
               <h3 className="font-bold text-gray-800 flex items-center gap-2"><FileText size={18} /> {t('documents', lang)}</h3>
               <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="text-xs font-bold text-brand-600 flex items-center gap-1 bg-brand-50 px-3 py-1.5 rounded-full active:scale-95 transition-all"
               >
                 {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                 <span>{t('upload', lang)}</span>
               </button>
               <input ref={fileInputRef} type="file" className="hidden" onChange={handleUpload} />
            </div>

            {docError && (
              <div className="p-3 bg-red-50 text-red-600 rounded-lg text-xs flex items-center gap-2 border border-red-100">
                <AlertCircle size={14} /> <span>{docError}</span>
              </div>
            )}

            <div className="space-y-3">
              {(localProperty.documents || []).length === 0 ? (
                <div className="text-center py-10 opacity-30">
                  <FileText size={48} className="mx-auto mb-2" />
                  <p className="text-xs font-bold uppercase tracking-widest">{t('no_documents_yet', lang)}</p>
                </div>
              ) : (
                localProperty.documents?.map(doc => {
                  const isLinkLoading = loadingUrls[doc.id];
                  const docUrl = signedUrls[doc.id] || doc.url;

                  return (
                    <div key={doc.id} className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400">
                          <FileText size={20} />
                        </div>
                        <div className="max-w-[150px]">
                          <p className="text-xs font-bold text-gray-900 truncate">{doc.name}</p>
                          <p className="text-[10px] text-gray-400">{new Date(doc.uploadedAt).toLocaleDateString(dateLocale)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isLinkLoading ? (
                          <div className="p-2"><Loader2 size={16} className="animate-spin text-gray-300" /></div>
                        ) : (
                          <a 
                            href={docUrl} 
                            target="_blank" 
                            rel="noreferrer" 
                            className={`p-2 rounded-lg transition-colors ${docUrl ? 'text-gray-400 hover:text-brand-600 hover:bg-brand-50' : 'text-gray-200 cursor-not-allowed'}`}
                          >
                            <ExternalLink size={16} />
                          </a>
                        )}
                        <button 
                          onClick={() => deleteDoc(doc)}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          {deletingId === doc.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="p-3 bg-blue-50 rounded-lg border border-blue-100 flex gap-2">
               <AlertCircle size={14} className="text-blue-500 shrink-0 mt-0.5" />
               <p className="text-[10px] text-blue-600 leading-tight">{t('private_documents_note', lang)}</p>
            </div>
          </div>
        );

      case 'transactions':
        return (
          <div className="space-y-4 animate-fade-in">
             <div className="flex justify-between items-center mb-2">
                <h3 className="font-bold text-gray-800 flex items-center gap-2"><History size={18} /> {t('property_ledger', lang)}</h3>
                <span className="text-[10px] font-black text-gray-400 uppercase">{transactions.length} {t('items', lang)}</span>
             </div>

             {isLoadingTxs ? (
               <div className="flex justify-center py-10"><Loader2 className="animate-spin text-brand-600" /></div>
             ) : transactions.length === 0 ? (
               <div className="text-center py-10 opacity-30">
                 <CreditCard size={48} className="mx-auto mb-2" />
                 <p className="text-xs font-bold uppercase tracking-widest">{t('no_transactions_recorded', lang)}</p>
               </div>
             ) : (
               <div className="space-y-2">
                 {transactions.map(tx => (
                   <div key={tx.id} className="bg-white p-3 rounded-xl border border-gray-100 shadow-sm flex justify-between items-center">
                      <div className="flex items-center gap-3">
                         <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${tx.type === 'income' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                            {tx.type === 'income' ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                         </div>
                         <div>
                            <p className="text-xs font-bold text-gray-900">{translateCategory(tx.category, lang)}</p>
                            {tx.notes && tx.notes !== tx.category && (
                              <p className="mt-0.5 max-w-[180px] truncate text-[10px] font-medium text-gray-500">{tx.notes}</p>
                            )}
                            <p className="text-[9px] text-gray-400">{new Date(tx.date).toLocaleDateString(dateLocale)}</p>
                         </div>
                      </div>
                      <span className={`text-sm font-black ${tx.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                        {tx.type === 'income' ? '+' : '-'}{currencyService.format(tx.amount, localProperty.currency)}
                      </span>
                   </div>
                 ))}
               </div>
             )}
          </div>
        );

      default: return null;
    }
  };

  return (
    <div className="h-full flex flex-col estate-surface pb-32">
       <div className="glass p-4 border-b border-gray-200 sticky top-0 z-10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button onClick={onBack} className={`p-2 ${rtl ? '-mr-2' : '-ml-2'} text-estate-navy hover:bg-[#eef0ed] rounded-full`}>
              <ArrowLeft size={20} className={rtl ? 'rotate-180' : ''} />
            </button>
            <div>
              <h1 className="font-bold text-lg leading-none truncate max-w-[200px]">{localProperty.address}</h1>
              <span className="text-xs text-gray-500">{translateCountry(localProperty.country, lang)}</span>
            </div>
          </div>
          <button onClick={onEdit} className="p-2 text-estate-navy hover:bg-[#eef0ed] rounded-full"><Pencil size={20} /></button>
       </div>
       <div className="flex glass border-b border-gray-200 sticky top-[60px] z-20 overflow-x-auto no-scrollbar shadow-sm">
          {[
            {key: 'overview', label: t('overview', lang)}, 
            {key: 'financials', label: t('financials', lang)}, 
            {key: 'partners', label: t('partners', lang)}, 
            {key: 'docs', label: t('docs', lang)}, 
            {key: 'transactions', label: t('transactions', lang)}
          ].map(tab => (
            <button 
              key={tab.key} 
              onClick={() => setActiveTab(tab.key as Tab)} 
              className={`flex-1 min-w-[80px] py-4 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all ${
                activeTab === tab.key 
                  ? 'border-estate-navy text-estate-navy bg-[#eef0ed]'
                  : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
       </div>
       <div className="p-4 flex-1 overflow-y-auto no-scrollbar">
         {renderContent()}
       </div>
    </div>
  );
};

function AddUnitForm({ onSave, onCancel, saving, error, currency, lang }: {
  onSave: (description: string, sizeSqm?: string) => void;
  onCancel: () => void;
  saving: boolean;
  error: string | null;
  currency: string;
  lang: Language;
}) {
  const [desc, setDesc] = React.useState('');
  const [size, setSize] = React.useState('');
  return (
    <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3 mb-3">
      <p className="text-xs font-bold text-gray-600 uppercase">{t('new_unit', lang)}</p>
      <input placeholder={t('description', lang)} value={desc} onChange={e => setDesc(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 text-sm" />
      <input placeholder={t('size_sqm', lang)} type="number" value={size} onChange={e => setSize(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 text-sm" />
      {error && <p className="text-red-600 text-xs">{error}</p>}
      <div className="flex gap-2">
        <button onClick={() => onSave(desc, size || undefined)} disabled={!desc.trim() || saving} className="flex-1 py-2 bg-estate-navy text-[#fbf3df] rounded-lg font-bold text-sm disabled:opacity-50">
          {saving ? <Loader2 size={16} className="animate-spin mx-auto" /> : t('save', lang)}
        </button>
        <button onClick={onCancel} disabled={saving} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-bold">{t('cancel', lang)}</button>
      </div>
    </div>
  );
}

function AddPartnerForm({ onSave, onCancel, saving, error, lang }: {
  onSave: (entityName: string, percentage: number) => void;
  onCancel: () => void;
  saving: boolean;
  error: string | null;
  lang: Language;
}) {
  const [name, setName] = React.useState('');
  const [pct, setPct] = React.useState('');
  return (
    <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3 mb-3">
      <p className="text-xs font-bold text-gray-600 uppercase">{t('new_partner', lang)}</p>
      <input placeholder={t('entity_name', lang)} value={name} onChange={e => setName(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 text-sm" />
      <input placeholder={t('percentage_0_100', lang)} type="number" min="0" max="100" value={pct} onChange={e => setPct(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 text-sm" />
      {error && <p className="text-red-600 text-xs">{error}</p>}
      <div className="flex gap-2">
        <button onClick={() => onSave(name.trim(), Number(pct) || 0)} disabled={!name.trim() || saving} className="flex-1 py-2 bg-estate-navy text-[#fbf3df] rounded-lg font-bold text-sm disabled:opacity-50">
          {saving ? <Loader2 size={16} className="animate-spin mx-auto" /> : t('save', lang)}
        </button>
        <button onClick={onCancel} disabled={saving} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-bold">{t('cancel', lang)}</button>
      </div>
    </div>
  );
}

function AddLoanForm({ onSave, onCancel, saving, error, currency, lang }: {
  onSave: (payload: { originalAmount: number; currentBalance: number; monthlyPayment: number; principalPayment: number; interestPayment: number }) => void;
  onCancel: () => void;
  saving: boolean;
  error: string | null;
  currency: string;
  lang: Language;
}) {
  const [original, setOriginal] = React.useState('');
  const [balance, setBalance] = React.useState('');
  const [monthly, setMonthly] = React.useState('');
  const [principal, setPrincipal] = React.useState('');
  const [interest, setInterest] = React.useState('');
  return (
    <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3 mb-3">
      <p className="text-xs font-bold text-gray-600 uppercase">{t('new_loan', lang)}</p>
      <input placeholder={t('original_amount', lang)} type="number" value={original} onChange={e => setOriginal(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 text-sm" />
      <input placeholder={t('current_balance', lang)} type="number" value={balance} onChange={e => setBalance(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 text-sm" />
      <input placeholder={t('monthly_payment', lang)} type="number" value={monthly} onChange={e => setMonthly(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 text-sm" />
      <input placeholder={t('principal_payment', lang)} type="number" value={principal} onChange={e => setPrincipal(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 text-sm" />
      <input placeholder={t('interest_payment', lang)} type="number" value={interest} onChange={e => setInterest(e.target.value)} className="w-full p-3 rounded-lg border border-gray-200 text-sm" />
      {error && <p className="text-red-600 text-xs">{error}</p>}
      <div className="flex gap-2">
        <button onClick={() => onSave({
          originalAmount: Number(original) || 0,
          currentBalance: Number(balance) || 0,
          monthlyPayment: Number(monthly) || 0,
          principalPayment: Number(principal) || 0,
          interestPayment: Number(interest) || 0,
        })} disabled={saving} className="flex-1 py-2 bg-estate-navy text-[#fbf3df] rounded-lg font-bold text-sm disabled:opacity-50">
          {saving ? <Loader2 size={16} className="animate-spin mx-auto" /> : t('save', lang)}
        </button>
        <button onClick={onCancel} disabled={saving} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-bold">{t('cancel', lang)}</button>
      </div>
    </div>
  );
}
