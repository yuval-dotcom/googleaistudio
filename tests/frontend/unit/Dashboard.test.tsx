import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Dashboard } from '../../../views/Dashboard';
import { currencyService } from '../../../services/currencyService';
import type { Company, Property, Transaction } from '../../../types';

const makeProperty = (overrides: Partial<Property>): Property => ({
  id: 'asset-1',
  userId: 'user-1',
  address: 'Family Office Asset',
  country: 'Israel',
  type: 'Commercial',
  currency: 'NIS',
  purchasePrice: 100,
  marketValue: 1000,
  incomeTaxRate: 0,
  propertyTaxRate: 0,
  partners: [{ uid: 'me', name: 'Me', percentage: 100, hasAccess: true }],
  ...overrides,
});

describe('Dashboard portfolio scope', () => {
  const transactions: Transaction[] = [];
  const setGlobalCurrency = vi.fn();
  const setLang = vi.fn();
  const setView = vi.fn();

  beforeEach(() => {
    currencyService.resetRates();
  });

  afterEach(() => {
    cleanup();
    currencyService.resetRates();
    vi.clearAllMocks();
  });

  it('offers company scopes from saved companies and asset holding companies', () => {
    const properties: Property[] = [
      makeProperty({ id: 'asset-1', holdingCompany: 'Family HoldCo' }),
      makeProperty({ id: 'asset-2', holdingCompany: 'Saved HoldCo' }),
    ];
    const companies: Company[] = [
      { id: 'saved-holdco', name: 'Saved HoldCo', userOwnership: 40 },
    ];

    render(
      <Dashboard
        properties={properties}
        transactions={transactions}
        companies={companies}
        globalCurrency="NIS"
        setGlobalCurrency={setGlobalCurrency}
        lang="en"
        setLang={setLang}
        setView={setView}
      />,
    );

    const scopeSelect = screen.getByLabelText('Portfolio view');
    expect(within(scopeSelect).getByRole('option', { name: 'Company: Family HoldCo' })).toBeInTheDocument();
    expect(within(scopeSelect).getByRole('option', { name: 'Company: Saved HoldCo' })).toBeInTheDocument();
  });

  it('updates the selected scope label when choosing an inferred company', () => {
    const properties: Property[] = [
      makeProperty({ id: 'asset-1', holdingCompany: 'Family HoldCo' }),
    ];

    render(
      <Dashboard
        properties={properties}
        transactions={transactions}
        companies={[]}
        globalCurrency="NIS"
        setGlobalCurrency={setGlobalCurrency}
        lang="en"
        setLang={setLang}
        setView={setView}
      />,
    );

    const scopeSelect = screen.getByLabelText('Portfolio view') as HTMLSelectElement;
    const companyOption = within(scopeSelect).getByRole('option', { name: 'Company: Family HoldCo' }) as HTMLOptionElement;
    fireEvent.change(scopeSelect, { target: { value: companyOption.value } });

    expect(screen.getAllByText('Family HoldCo').length).toBeGreaterThan(0);
  });

  it('includes purchase price in portfolio value when current value is missing', () => {
    render(
      <Dashboard
        properties={[
          makeProperty({
            id: 'asset-1',
            purchasePrice: 500_000,
            marketValue: 0,
            lease: undefined,
            units: undefined,
          }),
        ]}
        transactions={transactions}
        companies={[]}
        globalCurrency="NIS"
        setGlobalCurrency={setGlobalCurrency}
        lang="en"
        setLang={setLang}
        setView={setView}
      />,
    );

    expect(screen.getAllByText('₪500,000').length).toBeGreaterThan(0);
  });

  it('deduplicates partner scopes by name and hides placeholder partners', () => {
    const properties: Property[] = [
      makeProperty({
        id: 'asset-1',
        partners: [
          { uid: 'ownership-1', name: 'Family Partner', percentage: 50, hasAccess: true },
          { uid: 'ownership-2', name: 'Other partners', percentage: 50, hasAccess: false },
        ],
      }),
      makeProperty({
        id: 'asset-2',
        partners: [
          { uid: 'ownership-3', name: 'Family Partner', percentage: 40, hasAccess: true },
          { uid: 'ownership-4', name: 'Other partners', percentage: 60, hasAccess: false },
        ],
      }),
    ];

    render(
      <Dashboard
        properties={properties}
        transactions={transactions}
        companies={[]}
        globalCurrency="NIS"
        setGlobalCurrency={setGlobalCurrency}
        lang="en"
        setLang={setLang}
        setView={setView}
      />,
    );

    const scopeSelect = screen.getByLabelText('Portfolio view');
    expect(within(scopeSelect).getAllByRole('option', { name: 'Partner: Family Partner' })).toHaveLength(1);
    expect(within(scopeSelect).queryByRole('option', { name: 'Partner: Other partners' })).not.toBeInTheDocument();
  });

  it('shows gross asset value when viewing a company scope', () => {
    const properties: Property[] = [
      makeProperty({
        id: 'asset-1',
        holdingCompany: 'Family HoldCo',
        marketValue: 1_000,
        partners: [
          { uid: 'ownership-1', name: 'Family HoldCo', percentage: 25, hasAccess: true },
          { uid: 'ownership-2', name: 'שותפים אחרים', percentage: 75, hasAccess: false },
        ],
      }),
    ];

    render(
      <Dashboard
        properties={properties}
        transactions={transactions}
        companies={[]}
        globalCurrency="NIS"
        setGlobalCurrency={setGlobalCurrency}
        lang="en"
        setLang={setLang}
        setView={setView}
      />,
    );

    const scopeSelect = screen.getByLabelText('Portfolio view') as HTMLSelectElement;
    const companyOption = within(scopeSelect).getByRole('option', { name: 'Company: Family HoldCo' }) as HTMLOptionElement;
    fireEvent.change(scopeSelect, { target: { value: companyOption.value } });

    expect(screen.getAllByText('₪1,000').length).toBeGreaterThan(0);
  });

  it('shows country values in local investment currency and NIS', () => {
    const properties: Property[] = [
      makeProperty({
        id: 'israel-asset',
        address: 'Israel Asset',
        country: 'Israel',
        currency: 'NIS',
        purchasePrice: 800,
        marketValue: 1_000,
      }),
      makeProperty({
        id: 'germany-asset',
        address: 'Germany Asset',
        country: 'Germany',
        currency: 'EUR',
        purchasePrice: 150,
        marketValue: 200,
      }),
      makeProperty({
        id: 'usa-asset',
        address: 'USA Asset',
        country: 'USA',
        currency: 'USD',
        purchasePrice: 250,
        marketValue: 300,
      }),
    ];

    render(
      <Dashboard
        properties={properties}
        transactions={transactions}
        companies={[]}
        globalCurrency="NIS"
        setGlobalCurrency={setGlobalCurrency}
        lang="en"
        setLang={setLang}
        setView={setView}
      />,
    );

    expect(screen.getAllByText('$300').length).toBeGreaterThan(0);
    expect(screen.getAllByText('€200').length).toBeGreaterThan(0);
    expect(screen.getAllByText('₪1,000').length).toBeGreaterThan(0);

    const nisPanel = screen.getByLabelText('Current Value in NIS by Country');
    expect(within(nisPanel).getByText('₪1,125')).toBeInTheDocument();
    expect(within(nisPanel).getByText('₪810')).toBeInTheDocument();
  });

  it('shows FX gain or loss against the purchase exchange rate', () => {
    const properties: Property[] = [
      makeProperty({
        id: 'germany-asset',
        address: 'Germany Asset',
        country: 'Germany',
        currency: 'EUR',
        purchasePrice: 200,
        purchaseExchangeRate: 4.5,
        purchasePriceNIS: 900,
        marketValue: 200,
      }),
    ];

    render(
      <Dashboard
        properties={properties}
        transactions={transactions}
        companies={[]}
        globalCurrency="NIS"
        setGlobalCurrency={setGlobalCurrency}
        lang="en"
        setLang={setLang}
        setView={setView}
      />,
    );

    const fxPanel = screen.getByLabelText('FX Movement by Purchase Rate');
    expect(within(fxPanel).getByText('Germany • EUR')).toBeInTheDocument();
    expect(within(fxPanel).getByText('-10.0%')).toBeInTheDocument();
    expect(within(fxPanel).getByText('-₪90')).toBeInTheDocument();
    expect(within(fxPanel).getByText('4.5000')).toBeInTheDocument();
    expect(within(fxPanel).getByText('4.0500')).toBeInTheDocument();
  });
});
