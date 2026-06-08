import React, { Suspense, lazy } from 'react';
import { Database, Loader2, RefreshCcw } from 'lucide-react';
import { BottomNav } from '../components/BottomNav';
import type { AppViewModel } from '../models/appModel';
import { getDir, t } from '../services/translationService';
import { ViewState } from '../types';
import { Login } from './Login';

interface AppViewProps {
  viewModel: AppViewModel;
}

const Dashboard = lazy(() => import('./Dashboard').then((module) => ({ default: module.Dashboard })));
const Portfolio = lazy(() => import('./Portfolio').then((module) => ({ default: module.Portfolio })));
const PropertyDetail = lazy(() => import('./PropertyDetail').then((module) => ({ default: module.PropertyDetail })));
const PropertyEditor = lazy(() => import('./PropertyEditor').then((module) => ({ default: module.PropertyEditor })));
const QuickAdd = lazy(() => import('./QuickAdd').then((module) => ({ default: module.QuickAdd })));
const ChatAssistant = lazy(() => import('./ChatAssistant').then((module) => ({ default: module.ChatAssistant })));
const TaxReport = lazy(() => import('./TaxReport').then((module) => ({ default: module.TaxReport })));
const Settings = lazy(() => import('./Settings').then((module) => ({ default: module.Settings })));
const DealsAnalysis = lazy(() => import('./DealsAnalysis').then((module) => ({ default: module.DealsAnalysis })));

export const AppView: React.FC<AppViewProps> = ({ viewModel }) => {
  const mainBottomPadding = viewModel.showBottomNav
    ? 'pb-[calc(104px+env(safe-area-inset-bottom))]'
    : 'pb-[env(safe-area-inset-bottom)]';

  return (
    <div
      dir={getDir(viewModel.lang)}
      className="min-h-[var(--app-height)] w-full bg-transparent text-estate-ink font-sans flex justify-center md:p-4"
    >
      <div className="app-chrome h-[var(--app-height)] w-full max-w-7xl overflow-hidden relative flex flex-col md:h-[calc(var(--app-height)-2rem)] md:rounded-lg">
        <main className={`flex-1 overflow-y-auto no-scrollbar scroll-smooth pt-[env(safe-area-inset-top)] ${mainBottomPadding}`}>
          {viewModel.loading ? (
            <AppLoading />
          ) : (
            <Suspense fallback={<RouteLoading lang={viewModel.lang} />}>{renderRoute(viewModel)}</Suspense>
          )}
        </main>
        {viewModel.showBottomNav && (
          <BottomNav view={viewModel.view} setView={viewModel.setView} lang={viewModel.lang} />
        )}
      </div>
    </div>
  );
};

const AppLoading = () => (
  <div className="h-full flex flex-col items-center justify-center bg-[#151a28] text-[#fbf3df]">
    <Loader2 className="animate-spin mb-4" size={32} />
    <p className="text-xs font-black uppercase animate-pulse">SPY Real Estate Manager</p>
  </div>
);

const RouteLoading = ({ lang }: { lang: AppViewModel['lang'] }) => (
  <div className="min-h-full flex flex-col items-center justify-center estate-surface text-estate-ink">
    <Loader2 className="animate-spin mb-3 text-estate-navy" size={28} />
    <p className="text-[10px] font-black uppercase text-brand-600">{t('loading_view', lang)}</p>
  </div>
);

function renderLogin(viewModel: AppViewModel) {
  return (
    <Login
      onDemoLogin={viewModel.onDemoLogin}
      onNodeLogin={viewModel.onNodeLogin}
      lang={viewModel.lang}
      setLang={viewModel.setLang}
    />
  );
}

function renderRoute(viewModel: AppViewModel) {
  if (viewModel.dbError === 'MISSING_TABLES') {
    return <DatabaseSetupError lang={viewModel.lang} onRetry={viewModel.onRefreshData} />;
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
      ) : (
        <Portfolio
          properties={viewModel.properties}
          transactions={viewModel.transactions}
          globalCurrency={viewModel.globalCurrency}
          onRefresh={viewModel.onRefreshData}
          onSelectProperty={viewModel.onSelectProperty}
          onAddProperty={viewModel.onAddProperty}
          lang={viewModel.lang}
        />
      );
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
          lang={viewModel.lang}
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

const DatabaseSetupError = ({ lang, onRetry }: { lang: AppViewModel['lang']; onRetry: () => void }) => (
  <div className="h-full flex flex-col items-center justify-center p-6 text-center estate-surface">
    <Database size={48} className="text-brand-500 mb-4" />
    <h2 className="text-xl font-bold mb-2 text-estate-ink">{t('setup_required', lang)}</h2>
    <p className="text-xs text-estate-muted mb-4">
      {t('database_setup_help', lang)}
    </p>
    <button
      onClick={onRetry}
      className="bg-estate-navy text-[#fbf3df] px-8 py-3 rounded-full font-bold shadow-lg shadow-estate-navy/20 flex items-center gap-2"
    >
      <RefreshCcw size={18} /> {t('retry_connection', lang)}
    </button>
  </div>
);
