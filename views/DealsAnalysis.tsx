import React, { useEffect, useMemo, useState } from 'react';
import { CurrencyCode, Language, DealReport, DealWithMetrics } from '../types';
import { currencyService } from '../services/currencyService';
import {
  t,
  translateCountry,
  translateDealDecision,
  translateDealWarning,
  translateMarketResearchStatus,
  translatePortfolioNote,
  translatePropertyType,
  translateScenarioName,
} from '../services/translationService';
import {
  ArrowLeft,
  AlertTriangle,
  BarChart3,
  ExternalLink,
  FileText,
  LineChart,
  Loader2,
  Search,
  ShieldCheck,
} from 'lucide-react';

interface DealsAnalysisProps {
  lang: Language;
  globalCurrency: CurrencyCode;
  onBack: () => void;
  service: any;
}

type PrivacyMode = 'anonymous' | 'full_address';

function optionalNumber(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function formatPct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return 'n/a';
  return `${value.toFixed(1)}%`;
}

function formatRatio(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return 'n/a';
  return `${value.toFixed(2)}x`;
}

function decisionClass(decision?: string): string {
  if (decision === 'BUY') return 'text-emerald-700 bg-emerald-50 border-emerald-200';
  if (decision === 'AVOID') return 'text-red-700 bg-red-50 border-red-200';
  return 'text-amber-700 bg-amber-50 border-amber-200';
}

export const DealsAnalysis: React.FC<DealsAnalysisProps> = ({
  lang,
  globalCurrency,
  onBack,
  service,
}) => {
  const [deals, setDeals] = useState<DealWithMetrics[]>([]);
  const [reports, setReports] = useState<Record<string, DealReport>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [reportingDealId, setReportingDealId] = useState<string | null>(null);
  const [reportDraft, setReportDraft] = useState<{
    deal: DealWithMetrics;
    privacyMode: PrivacyMode;
    includeMarketResearch: boolean;
  } | null>(null);

  const [name, setName] = useState('');
  const [assetType, setAssetType] = useState('Commercial');
  const [country, setCountry] = useState('IL');
  const [currency, setCurrency] = useState<CurrencyCode>('NIS');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [equityAmount, setEquityAmount] = useState('');
  const [loanAmount, setLoanAmount] = useState('');
  const [interestRate, setInterestRate] = useState('');
  const [holdYears, setHoldYears] = useState('5');
  const [amortizationYears, setAmortizationYears] = useState('');
  const [annualDebtService, setAnnualDebtService] = useState('');
  const [expectedRent, setExpectedRent] = useState('');
  const [operatingExpenses, setOperatingExpenses] = useState('');
  const [expectedOccupancy, setExpectedOccupancy] = useState('0.95');
  const [acquisitionCosts, setAcquisitionCosts] = useState('');
  const [saleCosts, setSaleCosts] = useState('');
  const [capexReserve, setCapexReserve] = useState('');
  const [rentGrowthRate, setRentGrowthRate] = useState('');
  const [expenseGrowthRate, setExpenseGrowthRate] = useState('');
  const [exitCapRate, setExitCapRate] = useState('');
  const [terminalValue, setTerminalValue] = useState('');
  const [incomeTaxRate, setIncomeTaxRate] = useState('');
  const [purchaseExchangeRate, setPurchaseExchangeRate] = useState('');
  const [currentExchangeRate, setCurrentExchangeRate] = useState('');

  const title = t('deal_analysis', lang);
  const subtitle = t('deal_analysis_subtitle', lang);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (typeof service.getDeals !== 'function') {
        setLoading(false);
        setError(t('deal_analysis_backend_only', lang));
        return;
      }
      try {
        setLoading(true);
        setError(null);
        const data = await service.getDeals();
        if (!cancelled) setDeals(data || []);
      } catch (e: any) {
        if (!cancelled) setError(e.message || t('failed_to_load_deals', lang));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [lang, service]);

  useEffect(() => {
    if (currency === 'NIS') {
      setPurchaseExchangeRate('1');
      setCurrentExchangeRate('1');
      return;
    }
    const rate = currencyService.getRates()[currency];
    if (rate) setCurrentExchangeRate(String(rate));
  }, [currency]);

  const resetForm = () => {
    setName('');
    setCity('');
    setAddress('');
    setPurchasePrice('');
    setEquityAmount('');
    setLoanAmount('');
    setInterestRate('');
    setHoldYears('5');
    setAmortizationYears('');
    setAnnualDebtService('');
    setExpectedRent('');
    setOperatingExpenses('');
    setExpectedOccupancy('0.95');
    setAcquisitionCosts('');
    setSaleCosts('');
    setCapexReserve('');
    setRentGrowthRate('');
    setExpenseGrowthRate('');
    setExitCapRate('');
    setTerminalValue('');
    setIncomeTaxRate('');
  };

  const handleCreate = async () => {
    if (!name.trim() || !purchasePrice || !equityAmount) return;
    if (typeof service.createDeal !== 'function') return;
    setCreating(true);
    setError(null);
    try {
      const location = [city, country].filter(Boolean).join(', ');
      const payload = {
        name: name.trim(),
        assetType,
        country,
        city: city || undefined,
        address: address || undefined,
        currency,
        purchasePrice: Number(purchasePrice),
        equityAmount: Number(equityAmount),
        loanAmount: optionalNumber(loanAmount),
        interestRate: optionalNumber(interestRate),
        holdYears: optionalNumber(holdYears),
        amortizationYears: optionalNumber(amortizationYears),
        annualDebtService: optionalNumber(annualDebtService),
        expectedRent: optionalNumber(expectedRent),
        operatingExpenses: optionalNumber(operatingExpenses),
        expectedOccupancy: optionalNumber(expectedOccupancy),
        acquisitionCosts: optionalNumber(acquisitionCosts),
        saleCosts: optionalNumber(saleCosts),
        capexReserve: optionalNumber(capexReserve),
        rentGrowthRate: optionalNumber(rentGrowthRate),
        expenseGrowthRate: optionalNumber(expenseGrowthRate),
        exitCapRate: optionalNumber(exitCapRate),
        terminalValue: optionalNumber(terminalValue),
        incomeTaxRate: optionalNumber(incomeTaxRate),
        purchaseExchangeRate: optionalNumber(purchaseExchangeRate),
        currentExchangeRate: optionalNumber(currentExchangeRate),
        location: location || undefined,
      };
      const result: DealWithMetrics = await service.createDeal(payload);
      setDeals((prev) => [result, ...prev]);
      resetForm();
    } catch (e: any) {
      setError(e.message || t('failed_to_analyze_deal', lang));
    } finally {
      setCreating(false);
    }
  };

  const handleCreateReport = async () => {
    if (!reportDraft || typeof service.createDealReport !== 'function') return;
    setReportingDealId(reportDraft.deal.deal.id);
    setError(null);
    try {
      const report: DealReport = await service.createDealReport(reportDraft.deal.deal.id, {
        privacyMode: reportDraft.privacyMode,
        includeMarketResearch: reportDraft.includeMarketResearch,
      });
      setReports((prev) => ({ ...prev, [report.dealId]: report }));
      setReportDraft(null);
    } catch (e: any) {
      setError(e.message || t('failed_to_create_deal_report', lang));
    } finally {
      setReportingDealId(null);
    }
  };

  const formDisabled = creating || !name.trim() || !purchasePrice || !equityAmount;
  const recentDeals = useMemo(() => deals, [deals]);

  return (
    <div className="h-full flex flex-col estate-surface pb-32">
      <div className="glass p-4 border-b border-gray-200 sticky top-0 z-10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={onBack}
            className={`p-2 ${lang === 'he' ? '-mr-2' : '-ml-2'} text-estate-navy hover:bg-[#eef0ed] rounded-full`}
          >
            <ArrowLeft size={20} className={lang === 'he' ? 'rotate-180' : ''} />
          </button>
          <div>
            <h1 className="font-bold text-lg leading-none truncate max-w-[240px]">{title}</h1>
            <span className="text-xs text-gray-500">{subtitle}</span>
          </div>
        </div>
        <LineChart size={22} className="text-estate-navy" />
      </div>

      <div className="p-4 flex-1 overflow-y-auto no-scrollbar space-y-4">
        <div className="estate-panel p-4 rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-800">{t('new_deal', lang)}</h2>
            <span className="text-[10px] font-black uppercase tracking-widest text-estate-muted">{t('full_model', lang)}</span>
          </div>

          <input className="w-full p-2.5 rounded-lg border border-gray-200 text-sm" placeholder={t('asset_name', lang)} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <select className="w-full p-2.5 rounded-lg border border-gray-200 text-sm" value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="IL">{translateCountry('IL', lang)}</option>
              <option value="US">{translateCountry('US', lang)}</option>
              <option value="DE">{translateCountry('DE', lang)}</option>
            </select>
            <select className="w-full p-2.5 rounded-lg border border-gray-200 text-sm" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
              <option value="NIS">NIS</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input className="w-full p-2.5 rounded-lg border border-gray-200 text-sm" placeholder={t('city', lang)} value={city} onChange={(e) => setCity(e.target.value)} />
            <select className="w-full p-2.5 rounded-lg border border-gray-200 text-sm" value={assetType} onChange={(e) => setAssetType(e.target.value)}>
              <option value="Commercial">{translatePropertyType('Commercial', lang)}</option>
              <option value="Residential">{translatePropertyType('Residential', lang)}</option>
              <option value="Land">{translatePropertyType('Land', lang)}</option>
              <option value="Foreign">{translatePropertyType('Foreign', lang)}</option>
              <option value="PensionFund">{translatePropertyType('PensionFund', lang)}</option>
            </select>
          </div>
          <input className="w-full p-2.5 rounded-lg border border-gray-200 text-sm" placeholder={t('full_address_approval_hint', lang)} value={address} onChange={(e) => setAddress(e.target.value)} />

          <div className="grid grid-cols-2 gap-3">
            <NumberField label={`${t('purchase', lang)} (${currency})`} value={purchasePrice} onChange={setPurchasePrice} />
            <NumberField label={t('equity', lang)} value={equityAmount} onChange={setEquityAmount} />
            <NumberField label={t('loan', lang)} value={loanAmount} onChange={setLoanAmount} />
            <NumberField label={t('interest_pct', lang)} value={interestRate} onChange={setInterestRate} />
            <NumberField label={t('hold_years', lang)} value={holdYears} onChange={setHoldYears} />
            <NumberField label={t('amortization_years', lang)} value={amortizationYears} onChange={setAmortizationYears} />
            <NumberField label={t('annual_debt_service', lang)} value={annualDebtService} onChange={setAnnualDebtService} />
            <NumberField label={t('annual_rent', lang)} value={expectedRent} onChange={setExpectedRent} />
            <NumberField label={t('operating_expenses', lang)} value={operatingExpenses} onChange={setOperatingExpenses} />
            <NumberField label={t('occupancy_0_1', lang)} value={expectedOccupancy} onChange={setExpectedOccupancy} step="0.01" />
            <NumberField label={t('acquisition_costs', lang)} value={acquisitionCosts} onChange={setAcquisitionCosts} />
            <NumberField label={t('sale_costs', lang)} value={saleCosts} onChange={setSaleCosts} />
            <NumberField label={t('annual_capex_reserve', lang)} value={capexReserve} onChange={setCapexReserve} />
            <NumberField label={t('rent_growth_pct', lang)} value={rentGrowthRate} onChange={setRentGrowthRate} />
            <NumberField label={t('expense_growth_pct', lang)} value={expenseGrowthRate} onChange={setExpenseGrowthRate} />
            <NumberField label={t('exit_cap_pct', lang)} value={exitCapRate} onChange={setExitCapRate} />
            <NumberField label={t('terminal_value', lang)} value={terminalValue} onChange={setTerminalValue} />
            <NumberField label={t('income_tax_pct', lang)} value={incomeTaxRate} onChange={setIncomeTaxRate} />
            <NumberField label={t('purchase_fx', lang)} value={purchaseExchangeRate} onChange={setPurchaseExchangeRate} step="0.0001" />
            <NumberField label={t('current_fx', lang)} value={currentExchangeRate} onChange={setCurrentExchangeRate} step="0.0001" />
          </div>

          {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
          <button
            onClick={handleCreate}
            disabled={formDisabled}
            className="w-full py-2.5 mt-1 rounded-lg bg-estate-navy text-[#fbf3df] text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm shadow-estate-navy/20"
          >
            {creating ? <Loader2 size={16} className="animate-spin" /> : <LineChart size={16} />}
            <span>{t('analyze_deal', lang)}</span>
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-bold text-gray-800">{t('recent_analyses', lang)}</h2>
            {loading && <Loader2 size={16} className="animate-spin text-gray-400" />}
          </div>
          {recentDeals.length === 0 && !loading ? (
            <p className="text-xs text-gray-400">{t('no_analyzed_deals', lang)}</p>
          ) : (
            recentDeals.map((item) => (
              <DealCard
                key={item.deal.id}
                item={item}
                report={reports[item.deal.id]}
                globalCurrency={globalCurrency}
                loadingReport={reportingDealId === item.deal.id}
                lang={lang}
                onOpenReport={() =>
                  setReportDraft({
                    deal: item,
                    privacyMode: 'anonymous',
                    includeMarketResearch: true,
                  })
                }
              />
            ))
          )}
        </div>
      </div>

      {reportDraft && (
        <div className="fixed inset-0 z-50 bg-black/35 p-4 flex items-end sm:items-center justify-center">
          <div className="estate-panel rounded-lg p-4 w-full max-w-md space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck size={20} className="text-estate-navy" />
              <h3 className="font-black text-estate-ink">{t('create_deal_report', lang)}</h3>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                className={`rounded-lg border p-3 text-start text-xs font-bold ${reportDraft.privacyMode === 'anonymous' ? 'border-estate-navy bg-[#f6efe3]' : 'border-gray-200'}`}
                onClick={() => setReportDraft({ ...reportDraft, privacyMode: 'anonymous' })}
              >
                {t('anonymous', lang)}
              </button>
              <button
                className={`rounded-lg border p-3 text-start text-xs font-bold ${reportDraft.privacyMode === 'full_address' ? 'border-estate-navy bg-[#f6efe3]' : 'border-gray-200'}`}
                onClick={() => setReportDraft({ ...reportDraft, privacyMode: 'full_address' })}
              >
                {t('full_address', lang)}
              </button>
            </div>
            <label className="flex items-center gap-2 text-sm font-bold text-estate-ink">
              <input
                type="checkbox"
                checked={reportDraft.includeMarketResearch}
                onChange={(event) => setReportDraft({ ...reportDraft, includeMarketResearch: event.target.checked })}
              />
              {t('include_ai_market_research', lang)}
            </label>
            <div className="flex gap-2">
              <button className="flex-1 rounded-lg border border-gray-200 py-3 text-sm font-bold" onClick={() => setReportDraft(null)}>
                {t('cancel', lang)}
              </button>
              <button className="flex-1 rounded-lg bg-estate-navy py-3 text-sm font-bold text-[#fbf3df]" onClick={handleCreateReport}>
                {t('create', lang)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function NumberField({
  label,
  value,
  onChange,
  step = '1',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step?: string;
}) {
  return (
    <div>
      <label className="block text-[10px] text-gray-400 font-bold mb-1">{label}</label>
      <input
        type="number"
        step={step}
        className="w-full p-2.5 rounded-lg border border-gray-200 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function DealCard({
  item,
  report,
  globalCurrency,
  loadingReport,
  lang,
  onOpenReport,
}: {
  item: DealWithMetrics;
  report?: DealReport;
  globalCurrency: CurrencyCode;
  loadingReport: boolean;
  lang: Language;
  onOpenReport: () => void;
}) {
  const { deal, metrics } = item;
  const dealCurrency = (deal.currency as CurrencyCode) || globalCurrency;
  return (
    <div className="estate-panel p-3 rounded-lg space-y-3">
      <div className="flex justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-gray-900 truncate">{deal.name}</p>
          <p className="text-[10px] text-gray-400">
            {translatePropertyType(deal.assetType, lang)} • {deal.city || deal.location || translateCountry(deal.country, lang) || '—'}
          </p>
          <p className="text-[10px] text-gray-500 mt-1">
            {t('purchase', lang)}: {currencyService.format(deal.purchasePrice, dealCurrency)} • {t('equity', lang)}:{' '}
            {currencyService.format(deal.equityAmount, dealCurrency)}
          </p>
        </div>
        <div className="text-end shrink-0">
          <span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-black ${decisionClass(metrics.decision)}`}>
            {translateDealDecision(metrics.decision, lang)} {metrics.score != null ? `${metrics.score}` : ''}
          </span>
          <p className="mt-2 text-[10px] text-gray-400 uppercase font-black">{t('estimated_cap_rate', lang)}</p>
          <p className="text-sm font-bold text-brand-700">{formatPct(metrics.capRate)}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <MiniMetric label="CoC" value={formatPct(metrics.cashOnCashAfterDebt ?? metrics.cashOnCash)} />
        <MiniMetric label="LTV" value={formatPct(metrics.ltv)} />
        <MiniMetric label="DSCR" value={formatRatio(metrics.dscr)} />
      </div>

      <button
        onClick={onOpenReport}
        disabled={loadingReport}
        className="w-full rounded-lg border border-[#d8cdbc] bg-[#fffaf0] py-2 text-xs font-black text-estate-navy flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {loadingReport ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
        {t('full_report', lang)}
      </button>

      {report && <ReportView report={report} currency={dealCurrency} lang={lang} />}
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[#e6ddcf] bg-[#fffdf7] p-2">
      <p className="text-[9px] font-black uppercase text-estate-muted">{label}</p>
      <p className="text-xs font-black text-estate-ink">{value}</p>
    </div>
  );
}

function ReportView({ report, currency, lang }: { report: DealReport; currency: CurrencyCode; lang: Language }) {
  const metrics = report.numericMetrics;
  return (
    <div className="rounded-lg border border-[#e1d6c5] bg-[#fffdf8] p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 size={16} className="text-estate-navy" />
          <p className="text-xs font-black text-estate-ink">{t('investment_report', lang)}</p>
        </div>
        <span className={`rounded-full border px-2 py-1 text-[10px] font-black ${decisionClass(metrics.decision)}`}>
          {translateDealDecision(metrics.decision, lang)} {metrics.score}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <MiniMetric label="NOI" value={currencyService.format(metrics.noi, currency)} />
        <MiniMetric label={t('after_tax_cashflow', lang)} value={currencyService.format(metrics.cashFlowAfterTax, currency)} />
        <MiniMetric label="IRR" value={formatPct(metrics.irr)} />
        <MiniMetric label={t('fx_change', lang)} value={formatPct(metrics.fxChangePct)} />
      </div>

      {metrics.warnings.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-2">
          <div className="flex items-center gap-1 text-amber-800">
            <AlertTriangle size={14} />
            <p className="text-[10px] font-black uppercase">{t('risks', lang)}</p>
          </div>
          <ul className="mt-1 space-y-1 text-[11px] text-amber-900">
            {metrics.warnings.map((warning) => <li key={warning}>{translateDealWarning(warning, lang)}</li>)}
          </ul>
        </div>
      )}

      <div className="space-y-1">
        <p className="text-[10px] font-black uppercase text-estate-muted">{t('scenarios', lang)}</p>
        {metrics.scenarios.map((scenario) => (
          <div key={scenario.name} className="flex justify-between rounded-lg border border-[#eadfcd] px-2 py-1 text-[11px]">
            <span className="font-bold">{translateScenarioName(scenario.name, lang)}</span>
            <span>{formatPct(scenario.cashOnCashAfterDebt)} CoC • {formatPct(scenario.irr)} IRR</span>
          </div>
        ))}
      </div>

      <div className="space-y-1">
        <p className="text-[10px] font-black uppercase text-estate-muted">{t('portfolio_comparison', lang)}</p>
        <p className="text-[11px] text-estate-ink">
          {report.portfolioComparison.matchingAssets} {t('matching_assets', lang)} • {t('cap_delta', lang)} {formatPct(report.portfolioComparison.capRateDelta)} • {t('coc_delta', lang)} {formatPct(report.portfolioComparison.cashOnCashDelta)}
        </p>
        {report.portfolioComparison.notes.map((note) => <p key={note} className="text-[10px] text-gray-500">{translatePortfolioNote(note, lang)}</p>)}
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1">
          <Search size={14} className="text-estate-navy" />
          <p className="text-[10px] font-black uppercase text-estate-muted">{t('market_research', lang)}</p>
          <span className="text-[10px] font-bold text-gray-400">({translateMarketResearchStatus(report.marketResearch.status, lang)})</span>
        </div>
        {report.marketResearch.warning && <p className="text-[11px] text-amber-700">{report.marketResearch.warning}</p>}
        {report.marketResearch.text && <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-estate-ink">{report.marketResearch.text}</p>}
        {report.sources.length > 0 && (
          <div className="space-y-1">
            {report.sources.slice(0, 5).map((source) => (
              <a key={source.uri} href={source.uri} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[10px] font-bold text-estate-navy underline">
                <ExternalLink size={11} />
                {source.title}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
