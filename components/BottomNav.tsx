
import React from 'react';
import { Home, PieChart, Plus, FileText, MessageSquare } from 'lucide-react';
import { ViewState, Language } from '../types';
import { t } from '../services/translationService';

interface BottomNavProps {
  view: ViewState;
  setView: (v: ViewState) => void;
  lang: Language;
}

export const BottomNav: React.FC<BottomNavProps> = ({ view, setView, lang }) => {
  const navLabel = (v: ViewState) => {
    const labels: Partial<Record<ViewState, string>> = {
      [ViewState.HOME]: lang === 'he' ? 'בית' : 'Home',
      [ViewState.PORTFOLIO]: lang === 'he' ? 'נכסים' : 'Assets',
      [ViewState.CHAT]: lang === 'he' ? 'AI' : 'AI',
      [ViewState.TAX_REPORT]: lang === 'he' ? 'מס' : 'Tax',
    };
    return labels[v] || t('dashboard', lang);
  };

  const navItemClass = (v: ViewState) =>
    `flex flex-col items-center justify-center w-full min-h-[56px] space-y-1 rounded-lg transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-200 ${
      view === v ? 'text-estate-ink bg-[#f3ead8]' : 'text-[#74796f] hover:text-estate-ink hover:bg-[#fbf3df]'
    }`;

  return (
    <div className="absolute bottom-0 left-0 right-0 px-3 pb-[calc(10px+env(safe-area-inset-bottom))] z-50 pointer-events-none">
      <div className="glass pointer-events-auto flex justify-between items-center h-[76px] max-w-2xl mx-auto relative rounded-lg border border-[#ded6c8] shadow-2xl shadow-estate-navy/20 px-2">
        <button className={navItemClass(ViewState.HOME)} onClick={() => setView(ViewState.HOME)} aria-label={t('dashboard', lang)}>
          <Home size={24} strokeWidth={view === ViewState.HOME ? 2.5 : 2} />
          <span className="text-[10px] font-bold uppercase">{navLabel(ViewState.HOME)}</span>
        </button>

        <button className={navItemClass(ViewState.PORTFOLIO)} onClick={() => setView(ViewState.PORTFOLIO)} aria-label={t('portfolio', lang)}>
          <PieChart size={24} strokeWidth={view === ViewState.PORTFOLIO ? 2.5 : 2} />
          <span className="text-[10px] font-bold uppercase">{navLabel(ViewState.PORTFOLIO)}</span>
        </button>

        <div className="relative -top-7 px-1">
          <button 
            onClick={() => setView(ViewState.QUICK_ADD)}
            className="w-16 h-16 bg-estate-navy rounded-full shadow-2xl shadow-estate-navy/30 border border-brand-100/50 flex items-center justify-center text-[#fbf3df] active:scale-95 transition-transform hover:bg-brand-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-200"
            aria-label={lang === 'he' ? 'הוספה מהירה' : 'Quick add'}
          >
            <Plus size={32} strokeWidth={3} />
          </button>
        </div>

        <button className={navItemClass(ViewState.CHAT)} onClick={() => setView(ViewState.CHAT)} aria-label={t('chat', lang)}>
          <MessageSquare size={24} strokeWidth={view === ViewState.CHAT ? 2.5 : 2} />
          <span className="text-[10px] font-bold uppercase">{navLabel(ViewState.CHAT)}</span>
        </button>

        <button className={navItemClass(ViewState.TAX_REPORT)} onClick={() => setView(ViewState.TAX_REPORT)} aria-label={t('tax_report', lang)}>
          <FileText size={24} strokeWidth={view === ViewState.TAX_REPORT ? 2.5 : 2} />
          <span className="text-[10px] font-bold uppercase">{navLabel(ViewState.TAX_REPORT)}</span>
        </button>
      </div>
    </div>
  );
};
