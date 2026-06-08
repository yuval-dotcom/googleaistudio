
import React, { useState, useMemo } from 'react';
import { Language, Property, TransactionType } from '../types';
import { dataService } from '../services/mockDataService';
import { currencyService } from '../services/currencyService';
import { ArrowLeft, Check, Loader2, AlertTriangle } from 'lucide-react';
import { t, translateCategory, translateCountry, translateTransactionType } from '../services/translationService';

interface DataService {
  addTransaction?: (payload: { userId?: string; propertyId: string; amount: number; type: TransactionType; category: string; date: string; notes?: string }) => Promise<unknown>;
}

interface QuickAddProps {
  properties: Property[];
  service?: DataService;
  lang?: Language;
  onComplete: () => void;
  onCancel: () => void;
}

export const QuickAdd: React.FC<QuickAddProps> = ({ properties, service, lang = 'en', onComplete, onCancel }) => {
  const [amount, setAmount] = useState<string>('');
  const [type, setType] = useState<TransactionType>('income');
  const [propertyId, setPropertyId] = useState<string>(properties[0]?.id || '');
  const [category, setCategory] = useState<string>('Rent');
  const [notes, setNotes] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = {
    income: ['Rent', 'Deposit', 'Other'],
    expense: ['Maintenance', 'Mortgage', 'Tax', 'Utilities', 'Insurance', 'Repairs']
  };

  const selectedProperty = useMemo(() => properties.find(p => p.id === propertyId), [properties, propertyId]);
  const currencySymbol = useMemo(() => selectedProperty ? currencyService.getSymbol(selectedProperty.currency) : '$', [selectedProperty]);
  const isHebrew = lang === 'he';

  const handleNumPad = (val: string) => {
    if (val === 'back') {
      setAmount(prev => prev.slice(0, -1));
    } else if (val === '.') {
      if (!amount.includes('.')) setAmount(prev => prev + val);
    } else {
      setAmount(prev => prev + val);
    }
  };

  const handleSubmit = async () => {
    const val = parseFloat(amount);
    if (!amount || isNaN(val) || val <= 0 || !propertyId) return;

    setIsSaving(true);
    setError(null);
    const trimmedNotes = notes.trim();

    try {
      const effectiveService = service?.addTransaction ? service : dataService;

      await effectiveService.addTransaction!({
        userId: 'user1',
        propertyId,
        amount: val,
        type,
        category,
        date: new Date().toISOString(),
        notes: trimmedNotes || undefined,
      });

      onComplete();
    } catch (err: any) {
      console.error(err);
      setError(err.message || t('failed_to_save_transaction', lang));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 estate-surface z-[60] flex flex-col animate-slide-up h-[var(--app-height)] max-h-[var(--app-height)]">
      <div className="flex-none flex items-center justify-between p-4 glass border-b border-gray-100">
        <button onClick={onCancel} className="p-2 text-estate-navy hover:bg-[#eef0ed] rounded-full">
          <ArrowLeft size={24} className={isHebrew ? 'rotate-180' : ''} />
        </button>
        <h2 className="text-lg font-bold">{t('new_transaction', lang)}</h2>
        <div className="w-10" />
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="min-h-full flex flex-col p-4 max-w-md mx-auto">
          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-4 text-sm flex items-center gap-2 border border-red-200">
              <AlertTriangle size={18} />
              <span>{error}</span>
            </div>
          )}
          
          <div className="estate-panel p-6 rounded-lg mb-6">
            <div className="flex bg-[#f2eadc] p-1 rounded-lg mb-6">
              <button className={`flex-1 py-3 rounded-lg font-semibold text-sm transition-all ${type === 'income' ? 'bg-white text-green-600 shadow-sm' : 'text-gray-500'}`} onClick={() => { setType('income'); setCategory('Rent'); }}>{translateTransactionType('income', lang)}</button>
              <button className={`flex-1 py-3 rounded-lg font-semibold text-sm transition-all ${type === 'expense' ? 'bg-white text-red-600 shadow-sm' : 'text-gray-500'}`} onClick={() => { setType('expense'); setCategory('Maintenance'); }}>{translateTransactionType('expense', lang)}</button>
            </div>

            <div className="text-center mb-8">
              <p className="text-gray-400 text-sm mb-1">{t('amount', lang)}</p>
              <div className={`text-5xl font-bold tracking-tight overflow-hidden text-ellipsis whitespace-nowrap ${type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                <span className={`text-3xl align-top ${isHebrew ? 'ml-1' : 'mr-1'}`}>{currencySymbol}</span>
                {amount || '0'}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase mb-2">{t('property', lang)}</label>
                <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} className="w-full p-4 estate-input rounded-lg font-medium text-gray-800 outline-none appearance-none">
                  {properties.map(p => (
                    <option key={p.id} value={p.id}>{p.address} ({translateCountry(p.country, lang)})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">{t('category', lang)}</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full p-4 estate-input rounded-lg font-medium text-gray-800 outline-none appearance-none">
                  {categories[type].map(c => <option key={c} value={c}>{translateCategory(c, lang)}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">
                  {t('reason_notes', lang)}
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={500}
                  rows={3}
                  aria-label={t('reason_notes', lang)}
                  className="w-full resize-none p-4 estate-input rounded-lg font-medium text-gray-800 outline-none"
                  placeholder={t('reason_notes_placeholder', lang)}
                />
                <p className="mt-1 text-[10px] font-bold text-gray-400">
                  {notes.length}/500
                </p>
              </div>
            </div>
          </div>

          <div className="mt-auto pb-4">
            <div className="grid grid-cols-3 gap-3 mb-6">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, '.', 0].map((num) => (
                <button key={num} onClick={() => handleNumPad(num.toString())} className="h-14 rounded-lg bg-estate-panel border border-gray-200 text-2xl font-semibold text-gray-700 shadow-sm">{num}</button>
              ))}
              <button onClick={() => handleNumPad('back')} className="h-14 rounded-lg bg-estate-panel border border-gray-200 text-gray-700 flex items-center justify-center shadow-sm">⌫</button>
            </div>
            <button onClick={handleSubmit} disabled={!amount || parseFloat(amount) <= 0 || isSaving} className="w-full py-4 bg-estate-navy disabled:bg-gray-300 text-[#fbf3df] rounded-lg font-bold text-lg shadow-lg shadow-estate-navy/20 flex items-center justify-center space-x-2 active:scale-98">
              {isSaving ? <Loader2 className="animate-spin" size={24} /> : <Check size={24} />}
              <span>{isSaving ? t('saving', lang) : t('save_transaction', lang)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
