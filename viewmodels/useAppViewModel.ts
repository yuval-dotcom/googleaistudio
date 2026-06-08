import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NodeUser } from '../services/nodeAuthService';
import { clearToken, getMe, setToken } from '../services/nodeAuthService';
import { currencyService } from '../services/currencyService';
import { dataService as mockDataService } from '../services/mockDataService';
import { nodeApiDataService } from '../services/nodeApiDataService';
import type { Company, CurrencyCode, Language, Property } from '../types';
import { ViewState } from '../types';
import type { AppUser, DataServicePort, DatabaseErrorCode, AppViewModel } from '../models/appModel';
import { getPropertiesQueryKey, getTransactionsQueryKey, toAppUser } from '../models/appModel';

const GLOBAL_CURRENCY_STORAGE_KEY = 'global_currency';
const CURRENCY_API_KEY_STORAGE_KEY = 'currency_api_key';
const LANGUAGE_STORAGE_KEY = 'app_language';

function getErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  return 'code' in error ? String((error as { code?: unknown }).code) : undefined;
}

function readSavedCurrency(): CurrencyCode | null {
  try {
    const saved = localStorage.getItem(GLOBAL_CURRENCY_STORAGE_KEY);
    return saved === 'NIS' || saved === 'USD' || saved === 'EUR' ? saved : null;
  } catch (error) {
    console.error('Failed to load global currency', error);
    return null;
  }
}

function readSavedLanguage(): Language | null {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return saved === 'en' || saved === 'he' ? saved : null;
  } catch (error) {
    console.error('Failed to load language', error);
    return null;
  }
}

function persistLanguage(language: Language): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch (error) {
    console.error('Failed to persist language', error);
  }
}

function persistCurrency(currency: CurrencyCode): void {
  try {
    localStorage.setItem(GLOBAL_CURRENCY_STORAGE_KEY, currency);
  } catch (error) {
    console.error('Failed to persist global currency', error);
  }
}

function readCurrencyApiKey(): string {
  try {
    return localStorage.getItem(CURRENCY_API_KEY_STORAGE_KEY) || '';
  } catch (error) {
    console.error('Failed to load currency API key', error);
    return '';
  }
}

function shouldSkipLiveRateSync(): boolean {
  return import.meta.env.MODE === 'test' || Boolean((import.meta.env as { VITEST?: string }).VITEST);
}

export function useAppViewModel(): AppViewModel {
  const [view, setView] = useState<ViewState>(ViewState.LOGIN);
  const [user, setUser] = useState<AppUser | null>(null);
  const [globalCurrency, setGlobalCurrency] = useState<CurrencyCode>('NIS');
  const [lang, setLang] = useState<Language>(() => readSavedLanguage() || 'en');
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [dbError, setDbError] = useState<DatabaseErrorCode | null>(null);
  const [, setExchangeRatesVersion] = useState(0);

  const queryClient = useQueryClient();
  const activeService = useMemo<DataServicePort>(
    () => (isDemo ? mockDataService : nodeApiDataService) as DataServicePort,
    [isDemo],
  );
  const userId = user?.id;
  const hasDataAccess = Boolean(user || isDemo);
  const propertiesQueryKey = useMemo(() => getPropertiesQueryKey(isDemo, userId), [isDemo, userId]);
  const transactionsQueryKey = useMemo(() => getTransactionsQueryKey(isDemo, userId), [isDemo, userId]);
  const companiesQueryKey = useMemo(() => ['companies', { isDemo, userId }] as const, [isDemo, userId]);

  const {
    data: properties = [],
    error: propertiesError,
    isError: isPropertiesError,
    isFetching: isPropertiesFetching,
  } = useQuery({
    queryKey: propertiesQueryKey,
    queryFn: () => activeService.getProperties(),
    enabled: hasDataAccess,
  });

  const {
    data: transactions = [],
    error: transactionsError,
    isError: isTransactionsError,
    isFetching: isTransactionsFetching,
  } = useQuery({
    queryKey: transactionsQueryKey,
    queryFn: () => activeService.getTransactions(),
    enabled: hasDataAccess,
  });

  const { data: companies = [] } = useQuery({
    queryKey: companiesQueryKey,
    queryFn: () => activeService.getCompanies?.() ?? Promise.resolve([] as Company[]),
    enabled: hasDataAccess,
  });

  useEffect(() => {
    const saved = readSavedCurrency();
    if (saved) setGlobalCurrency(saved);
  }, []);

  useEffect(() => {
    persistCurrency(globalCurrency);
  }, [globalCurrency]);

  useEffect(() => {
    persistLanguage(lang);
  }, [lang]);

  useEffect(() => {
    return currencyService.subscribe(() => {
      setExchangeRatesVersion((version) => version + 1);
    });
  }, []);

  useEffect(() => {
    if (shouldSkipLiveRateSync()) return;

    let cancelled = false;
    const apiKey = readCurrencyApiKey();

    currencyService
      .fetchLiveRates(apiKey)
      .catch((error) => {
        if (!cancelled) console.warn('Failed to refresh live exchange rates', error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    getMe()
      .then((me) => {
        if (cancelled) return;
        if (me) {
          setUser(toAppUser(me, 'node'));
          setView(ViewState.HOME);
        }
      })
      .catch((error) => {
        if (!cancelled) console.error('Failed to restore session', error);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isPropertiesError || !propertiesError) return;
    console.error('Properties fetch error:', propertiesError);
    if (!isDemo && getErrorCode(propertiesError) === '42P01') {
      setDbError('MISSING_TABLES');
    }
  }, [isPropertiesError, propertiesError, isDemo]);

  useEffect(() => {
    if (!isTransactionsError || !transactionsError) return;
    console.error('Transactions fetch error:', transactionsError);
  }, [isTransactionsError, transactionsError]);

  const refreshData = useCallback(async () => {
    if (!hasDataAccess) return;
    setDbError(null);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['properties'] }),
      queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      queryClient.invalidateQueries({ queryKey: ['companies'] }),
    ]);
  }, [hasDataAccess, queryClient]);

  const onDemoLogin = useCallback(() => {
    setIsDemo(true);
    setUser({ id: 'demo', source: 'demo' });
    setSelectedProperty(null);
    setEditingProperty(null);
    setDbError(null);
    setView(ViewState.HOME);
  }, []);

  const onNodeLogin = useCallback((nodeUser: NodeUser, token: string) => {
    setToken(token);
    setIsDemo(false);
    setUser(toAppUser(nodeUser, 'node'));
    setSelectedProperty(null);
    setEditingProperty(null);
    setDbError(null);
    setView(ViewState.HOME);
  }, []);

  const onLogout = useCallback(async () => {
    if (!isDemo) clearToken();
    setIsDemo(false);
    setUser(null);
    setSelectedProperty(null);
    setEditingProperty(null);
    setDbError(null);
    setView(ViewState.LOGIN);
    queryClient.clear();
  }, [isDemo, queryClient]);

  const onSelectProperty = useCallback((property: Property) => {
    setSelectedProperty(property);
    setView(ViewState.PROPERTY_DETAIL);
  }, []);

  const onAddProperty = useCallback(() => {
    setEditingProperty(null);
    setView(ViewState.PROPERTY_EDIT);
  }, []);

  const onEditSelectedProperty = useCallback(() => {
    setEditingProperty(selectedProperty);
    setView(ViewState.PROPERTY_EDIT);
  }, [selectedProperty]);

  const onPropertyUpdated = useCallback(
    (property: Property) => {
      queryClient.setQueryData<Property[] | undefined>(propertiesQueryKey, (previous = []) =>
        previous.map((item) => (item.id === property.id ? property : item)),
      );
      setSelectedProperty(property);
    },
    [propertiesQueryKey, queryClient],
  );

  const onPropertyEditorSaved = useCallback(() => {
    void refreshData();
    setView(ViewState.PORTFOLIO);
  }, [refreshData]);

  const onPropertyEditorCancelled = useCallback(() => {
    setView(ViewState.PORTFOLIO);
  }, []);

  const onQuickAddCompleted = useCallback(() => {
    void refreshData();
    setView(ViewState.HOME);
  }, [refreshData]);

  const onQuickAddCancelled = useCallback(() => {
    setView(ViewState.HOME);
  }, []);

  const showBottomNav =
    hasDataAccess &&
    view !== ViewState.QUICK_ADD &&
    view !== ViewState.PROPERTY_EDIT &&
    view !== ViewState.LOGIN;

  return {
    view,
    user,
    isDemo,
    loading,
    dbError,
    properties,
    transactions,
    companies,
    globalCurrency,
    lang,
    selectedProperty,
    editingProperty,
    activeService,
    showBottomNav,
    isPropertiesFetching,
    isTransactionsFetching,
    setView,
    setGlobalCurrency,
    setLang,
    onDemoLogin,
    onNodeLogin,
    onLogout,
    onRefreshData: refreshData,
    onSelectProperty,
    onAddProperty,
    onEditSelectedProperty,
    onPropertyUpdated,
    onPropertyEditorSaved,
    onPropertyEditorCancelled,
    onQuickAddCompleted,
    onQuickAddCancelled,
  };
}
