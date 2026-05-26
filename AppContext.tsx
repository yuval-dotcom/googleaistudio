import React, { createContext, useContext } from 'react';
import type { CurrencyCode, Language, Property, Transaction } from './types';
import type { DataServicePort } from './models/appModel';
import { useAppViewModel } from './viewmodels/useAppViewModel';

interface AppContextType {
  properties: Property[];
  transactions: Transaction[];
  globalCurrency: CurrencyCode;
  lang: Language;
  loading: boolean;
  error: string | null;
  setGlobalCurrency: (c: CurrencyCode) => void;
  setLang: (l: Language) => void;
  refreshData: () => Promise<void>;
  updatePropertyLocally: (p: Property) => void;
  isDemo: boolean;
  setIsDemo: (val: boolean) => void;
  dataService: DataServicePort;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const viewModel = useAppViewModel();

  const setIsDemo = (enabled: boolean) => {
    if (enabled) {
      viewModel.onDemoLogin();
      return;
    }
    void viewModel.onLogout();
  };

  return (
    <AppContext.Provider value={{
      properties: viewModel.properties,
      transactions: viewModel.transactions,
      globalCurrency: viewModel.globalCurrency,
      lang: viewModel.lang,
      loading: viewModel.loading || viewModel.isPropertiesFetching || viewModel.isTransactionsFetching,
      error: viewModel.dbError,
      setGlobalCurrency: viewModel.setGlobalCurrency,
      setLang: viewModel.setLang,
      refreshData: viewModel.onRefreshData,
      updatePropertyLocally: viewModel.onPropertyUpdated,
      isDemo: viewModel.isDemo,
      setIsDemo,
      dataService: viewModel.activeService
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider");
  return context;
};
