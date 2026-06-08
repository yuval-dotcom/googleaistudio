import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../server/services/geminiProvider.js', () => ({
  runGenerateGrounded: vi.fn(),
}));

import { runGenerateGrounded } from '../../../server/services/geminiProvider.js';
import {
  buildDealMarketResearchPrompt,
  researchMarketForDeal,
} from '../../../server/services/marketResearchService.ts';

const deal = {
  id: 'deal-1',
  userId: 'user-1',
  name: 'Yuval family office secret building',
  country: 'DE',
  city: 'Berlin',
  location: 'Secret inner courtyard',
  address: '10 Private Street',
  assetType: 'COMMERCIAL',
  currency: 'EUR',
  purchasePrice: 1_000_000,
  expectedRent: 80_000,
  operatingExpenses: 15_000,
  expectedOccupancy: 0.95,
} as any;

const metrics = {
  capRate: 6.2,
  cashOnCashAfterDebt: 4.1,
  ltv: 65,
  dscr: 1.35,
  irr: 9.4,
  decision: 'CHECK',
} as any;

describe('marketResearchService privacy and source verification', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not include full address, exact location or private deal name in anonymous prompts', () => {
    const prompt = buildDealMarketResearchPrompt(deal, metrics, 'anonymous');

    expect(prompt).toContain('Privacy mode: anonymous');
    expect(prompt).toContain('Location: Berlin, DE');
    expect(prompt).toContain('An anonymized potential property');
    expect(prompt).not.toContain('10 Private Street');
    expect(prompt).not.toContain('Secret inner courtyard');
    expect(prompt).not.toContain('Yuval family office secret building');
  });

  it('includes full location only after full_address privacy approval', () => {
    const prompt = buildDealMarketResearchPrompt(deal, metrics, 'full_address');

    expect(prompt).toContain('Privacy mode: full_address');
    expect(prompt).toContain('Yuval family office secret building');
    expect(prompt).toContain('10 Private Street');
    expect(prompt).toContain('Secret inner courtyard');
  });

  it('marks AI research as unverified when Google grounding returns no sources', async () => {
    (runGenerateGrounded as any).mockResolvedValue({
      text: 'Market appears liquid, but no citations are available.',
      sources: [],
      queries: ['Berlin commercial real estate cap rates'],
    });

    const result = await researchMarketForDeal({
      apiKey: 'gemini-key',
      deal,
      metrics,
      privacyMode: 'anonymous',
    });

    expect(result.status).toBe('unverified');
    expect(result.sources).toEqual([]);
    expect(result.warning).toContain('No grounded sources');
    expect(runGenerateGrounded).toHaveBeenCalledWith(
      'gemini-key',
      expect.objectContaining({
        prompt: expect.not.stringContaining('10 Private Street'),
      }),
    );
  });

  it('deduplicates grounded sources before returning verified research', async () => {
    (runGenerateGrounded as any).mockResolvedValue({
      text: 'Grounded note.',
      sources: [
        { title: 'Market report', uri: 'https://example.com/report' },
        { title: 'Market report duplicate', uri: 'https://example.com/report' },
        { title: 'Public statistics', uri: 'https://example.com/stats' },
      ],
      queries: ['Berlin commercial real estate cap rates'],
    });

    const result = await researchMarketForDeal({
      apiKey: 'gemini-key',
      deal,
      metrics,
      privacyMode: 'full_address',
    });

    expect(result.status).toBe('verified');
    expect(result.sources).toEqual([
      { title: 'Market report', uri: 'https://example.com/report' },
      { title: 'Public statistics', uri: 'https://example.com/stats' },
    ]);
  });

  it('does not call Gemini when the API key is missing', async () => {
    const result = await researchMarketForDeal({
      apiKey: '',
      deal,
      metrics,
      privacyMode: 'anonymous',
    });

    expect(result.status).toBe('unavailable');
    expect(result.warning).toContain('not configured');
    expect(runGenerateGrounded).not.toHaveBeenCalled();
  });
});
