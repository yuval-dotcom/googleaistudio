import React from 'react';
import { Card } from '../components/Card';
import { Property, Transaction, CurrencyCode, Language } from '../types';
import { FileText, Globe, Calculator, Download } from 'lucide-react';
import { currencyService } from '../services/currencyService';
import { t, translateCountry } from '../services/translationService';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

type TaxReportExportRow = Record<string, string | number>;

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function createCsv(rows: TaxReportExportRow[]): string {
  if (rows.length === 0) return '\uFEFF';
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => headers.map((header) => sanitizeCsvCell(row[header])).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

interface TaxReportProps {
  properties: Property[];
  transactions: Transaction[];
  globalCurrency: CurrencyCode;
  lang: Language;
}

export const TaxReport: React.FC<TaxReportProps> = ({ properties, transactions, globalCurrency, lang }) => {
  
  let totalTaxLiability = 0;
  const countryIncomeMap: Record<string, number> = {};

  const breakdown = properties.map(property => {
    const propTxs = transactions.filter(t => t.propertyId === property.id);
    
    const income = propTxs.filter(t => t.type === 'income').reduce((sum, t) => {
        return sum + currencyService.convert(t.amount, property.currency, globalCurrency);
    }, 0);

    // Aggregate for Chart
    if (!countryIncomeMap[property.country]) countryIncomeMap[property.country] = 0;
    countryIncomeMap[property.country] += income;

    const opExpenses = propTxs.filter(t => t.type === 'expense' && t.category !== 'Mortgage').reduce((sum, t) => {
        return sum + currencyService.convert(t.amount, property.currency, globalCurrency);
    }, 0);
    
    const grossNoi = income - opExpenses;
    const assetValue = property.marketValue > 0 ? property.marketValue : property.purchasePrice;
    const marketValueGlobal = currencyService.convert(assetValue, property.currency, globalCurrency);
    const annualPropertyTax = marketValueGlobal * (property.propertyTaxRate / 100);
    const loanBalanceGlobal = currencyService.convert(property.loanBalance || 0, property.currency, globalCurrency);
    const annualMortgageInterest = loanBalanceGlobal * ((property.mortgageInterestRate || 0) / 100);
    const taxableIncome = Math.max(0, grossNoi - annualPropertyTax - annualMortgageInterest);
    const estimatedTax = taxableIncome * (property.incomeTaxRate / 100);
    
    totalTaxLiability += estimatedTax;

    return {
      Address: property.address,
      Country: property.country,
      GrossNOI: grossNoi,
      EstTax: estimatedTax,
    };
  });

  const pieData = Object.keys(countryIncomeMap).map(key => ({
    name: key, value: countryIncomeMap[key]
  }));
  const COLORS = ['#1f2a44', '#b99150', '#68745d', '#9b5744'];

  const handleExport = () => {
    const data = breakdown.map(item => ({
      ...item,
      GrossNOI: currencyService.format(item.GrossNOI, globalCurrency),
      EstTax: currencyService.format(item.EstTax, globalCurrency)
    }));

    const blob = new Blob([createCsv(data)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Global_Tax_Report.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="pb-32 animate-fade-in estate-surface min-h-full p-4">
      <header className="mb-6 flex justify-between items-center">
        <div>
          <p className="text-[9px] font-black uppercase text-brand-600">{t('accountant_view', lang)}</p>
          <h1 className="mt-1 text-2xl font-black text-estate-ink">{t('tax_report', lang)}</h1>
          <p className="text-estate-muted text-sm">{t('estimated', lang)} ({globalCurrency})</p>
        </div>
        <button 
          onClick={handleExport}
          className="flex items-center gap-1 bg-estate-navy text-[#fbf3df] px-3 py-2 rounded-lg text-xs font-bold shadow-sm shadow-estate-navy/20 active:scale-95"
        >
          <Download size={14} />
          {t('export_excel', lang)}
        </button>
      </header>

      {/* Summary Card */}
      <Card className="!bg-estate-navy !text-[#fbf3df] !border-estate-navy mb-6">
        <div className="flex items-center space-x-3 gap-3 mb-2 opacity-80">
          <Globe size={18} className="text-brand-200" />
          <span className="text-sm font-medium">{t('tax_liability', lang)}</span>
        </div>
        <h2 className="text-4xl font-bold">
            {currencyService.format(totalTaxLiability, globalCurrency)}
        </h2>
      </Card>

      {/* Pie Chart: Income by Country */}
      <div className="estate-panel p-4 rounded-lg mb-6">
         <h3 className="font-bold text-estate-ink mb-2">{t('income_by_country', lang)}</h3>
         <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={30} outerRadius={60} fill="#8884d8" paddingAngle={5} dataKey="value">
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => currencyService.format(val, globalCurrency)} />
              </PieChart>
            </ResponsiveContainer>
         </div>
      </div>

      {/* Breakdown List */}
      <div className="space-y-3">
        {breakdown.map((item, idx) => (
          <Card key={idx} className="p-4 flex justify-between items-center">
            <div>
              <h4 className="font-bold text-estate-ink text-sm">{item.Address}</h4>
              <p className="text-xs text-estate-muted">{translateCountry(item.Country, lang)}</p>
            </div>
            <div className="text-end">
              <span className="block font-bold text-estate-ink">
                  {currencyService.format(item.EstTax, globalCurrency)}
              </span>
              <span className="text-[10px] text-estate-muted">{t('tax_short_label', lang)}</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
