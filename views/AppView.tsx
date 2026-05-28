import React from 'react';
import { Database, Loader2, RefreshCcw } from 'lucide-react';
import { BottomNav } from '../components/BottomNav';
import type { AppViewModel } from '../models/appModel';
import { getDir } from '../services/translationService';
import { ViewState } from '../types';
import { ChatAssistant } from './ChatAssistant';
import { Dashboard } from './Dashboard';
import { DealsAnalysis } from './DealsAnalysis';
import { Login } from './Login';
import { Portfolio } from './Portfolio';
import { PropertyDetail } from './PropertyDetail';
import { PropertyEditor } from './PropertyEditor';
import { QuickAdd } from './QuickAdd';
import { Settings } from './Settings';
import { TaxReport } from './TaxReport';

interface AppViewProps {
  viewModel: AppViewModel;
}

export const AppView: React.FC<AppViewProps> = ({ viewModel }) => {
  return (
    <div
      dir={getDir(viewModel.lang)}
      className="h-[100dvh] w-full max-w-[520px] mx-auto bg-estate-paper shadow-2xl overflow-hidden relative flex flex-col font-sans"
    >
      <main className="flex-1 overflow-y-auto no-scrollbar scroll-smooth pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        {viewModel.loading ? <AppLoading /> : renderRoute(viewModel)}
      </main>
      {viewModel.showBottomNav && (
        <BottomNav view={viewModel.view} setView={viewModel.setView} lang={viewModel.lang} />
      )}
    </div>
  );
};

const AppLoading = () => (
  <div className="h-full flex flex-col items-center justify-center bg-[#151a28] text-[#fbf3df]">
    <Loader2 className="animate-spin mb-4" size={32} />
    <p className="text-xs font-black uppercase animate-pulse">Real Estate Manager</p>
  </div>
);

function renderLogin(viewModel: AppViewModel) {
  return <Login onDemoLogin={viewModel.onDemoLogin} onNodeLogin={viewModel.onNodeLogin} />;
}

function renderRoute(viewModel: AppViewModel) {
  if (viewModel.dbError === 'MISSING_TABLES') {
    return <DatabaseSetupError onRetry={viewModel.onRefreshData} />;
  }

  if (!viewModel.user && !viewModel.isDemo) {
    return renderLogin(viewModel);
  }

  switch (viewModel.view) {
    case ViewState.LOGIN:
      return renderLogin(viewModel);
    case ViewState.HOME:
      return (
        <Dashboard
          properties={viewModel.properties}
          transactions={viewModel.transactions}
          companies={viewModel.companies}
          globalCurrency={viewModel.globalCurrency}
          setGlobalCurrency={viewModel.setGlobalCurrency}
          lang={viewModel.lang}
          setLang={viewModel.setLang}
          setView={viewModel.setView}
        />
      );
    case ViewState.PORTFOLIO:
      return (
        <Portfolio
          properties={viewModel.properties}
          transactions={viewModel.transactions}
          globalCurrency={viewModel.globalCurrency}
          lang={viewModel.lang}
          onRefresh={viewModel.onRefreshData}
          onSelectProperty={viewModel.onSelectProperty}
          onAddProperty={viewModel.onAddProperty}
        />
      );
    case ViewState.PROPERTY_DETAIL:
      return viewModel.selectedProperty ? (
        <PropertyDetail
          property={viewModel.selectedProperty}
          onBack={() => viewModel.setView(ViewState.PORTFOLIO)}
          lang={viewModel.lang}
          service={viewModel.activeService}
          onEdit={viewModel.onEditSelectedProperty}
          onUpdate={viewModel.onPropertyUpdated}
        />
      ) : null;
    case ViewState.PROPERTY_EDIT:
      return (
        <PropertyEditor
          property={viewModel.editingProperty}
          onSave={viewModel.onPropertyEditorSaved}
          onCancel={viewModel.onPropertyEditorCancelled}
          lang={viewModel.lang}
          service={viewModel.activeService}
        />
      );
    case ViewState.QUICK_ADD:
      return (
        <QuickAdd
          properties={viewModel.properties}
          service={viewModel.activeService}
          onComplete={viewModel.onQuickAddCompleted}
          onCancel={viewModel.onQuickAddCancelled}
        />
      );
    case ViewState.CHAT:
      return (
        <ChatAssistant
          lang={viewModel.lang}
          properties={viewModel.properties}
          transactions={viewModel.transactions}
        />
      );
    case ViewState.TAX_REPORT:
      return (
        <TaxReport
          properties={viewModel.properties}
          transactions={viewModel.transactions}
          globalCurrency={viewModel.globalCurrency}
          lang={viewModel.lang}
        />
      );
    case ViewState.SETTINGS:
      return (
        <Settings
          onBack={() => viewModel.setView(ViewState.HOME)}
          onLogout={viewModel.onLogout}
          onSave={viewModel.onRefreshData}
          lang={viewModel.lang}
          service={viewModel.activeService}
          currentUser={viewModel.user}
          showServerLinks={viewModel.user?.source === 'node'}
          assetsCount={viewModel.properties.length}
        />
      );
    case ViewState.DEALS:
      return (
        <DealsAnalysis
          lang={viewModel.lang}
          globalCurrency={viewModel.globalCurrency}
          onBack={() => viewModel.setView(ViewState.HOME)}
          service={viewModel.activeService}
        />
      );
    default:
      return renderLogin(viewModel);
  }
}

const DatabaseSetupError = ({ onRetry }: { onRetry: () => void }) => (
  <div className="h-full flex flex-col items-center justify-center p-6 text-center estate-surface">
    <Database size={48} className="text-brand-500 mb-4" />
    <h2 className="text-xl font-bold mb-2 text-estate-ink">Setup Required</h2>
    <p className="text-xs text-estate-muted mb-4">
      The database schema may be missing. Run{' '}
      <code className="bg-brand-50 px-1 rounded">npx prisma migrate deploy</code> on the server, then retry.
    </p>
    <button
      onClick={onRetry}
      className="bg-estate-navy text-[#fbf3df] px-8 py-3 rounded-full font-bold shadow-lg shadow-estate-navy/20 flex items-center gap-2"
    >
      <RefreshCcw size={18} /> Retry Connection
    </button>
  </div>
);
