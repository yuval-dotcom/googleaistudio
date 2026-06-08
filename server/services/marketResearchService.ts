import type { PotentialDeal } from '@prisma/client';
import type { NumericDealMetrics } from './dealAnalysisModel.js';
import { runGenerateGrounded } from './geminiProvider.js';

export type DealPrivacyMode = 'anonymous' | 'full_address';

export interface MarketResearchSource {
  title: string;
  uri: string;
}

export interface MarketResearchResult {
  status: 'verified' | 'unverified' | 'unavailable' | 'skipped';
  text: string;
  sources: MarketResearchSource[];
  queries: string[];
  privacyMode: DealPrivacyMode;
  checkedAt: string;
  warning?: string;
}

function compactLocation(deal: Pick<PotentialDeal, 'country' | 'city' | 'location' | 'address'>, privacyMode: DealPrivacyMode): string {
  const parts = [deal.city, deal.country].filter(Boolean).join(', ');
  if (privacyMode === 'full_address') {
    return [deal.address, deal.location, parts].filter(Boolean).join(', ');
  }
  return parts || deal.country || 'Unknown market';
}

export function buildDealMarketResearchPrompt(
  deal: Pick<
    PotentialDeal,
    | 'name'
    | 'country'
    | 'city'
    | 'location'
    | 'address'
    | 'assetType'
    | 'currency'
    | 'purchasePrice'
    | 'expectedRent'
    | 'operatingExpenses'
    | 'expectedOccupancy'
  >,
  metrics: Pick<NumericDealMetrics, 'capRate' | 'cashOnCashAfterDebt' | 'ltv' | 'dscr' | 'irr' | 'decision'>,
  privacyMode: DealPrivacyMode,
): string {
  const location = compactLocation(deal, privacyMode);
  const name = privacyMode === 'full_address' ? deal.name : 'An anonymized potential property';
  return `
Research the current real-estate investment market for this potential deal.

Privacy mode: ${privacyMode}.
Deal name: ${name}.
Location: ${location}.
Asset type: ${deal.assetType}.
Currency: ${deal.currency}.
Purchase price: ${deal.purchasePrice}.
Expected annual rent: ${deal.expectedRent ?? 0}.
Expected occupancy: ${deal.expectedOccupancy ?? 1}.
Operating expenses: ${deal.operatingExpenses ?? 0}.
Calculated cap rate: ${metrics.capRate}%.
Calculated cash-on-cash after debt: ${metrics.cashOnCashAfterDebt}%.
Calculated LTV: ${metrics.ltv}%.
Calculated DSCR: ${metrics.dscr ?? 'n/a'}.
Calculated IRR: ${metrics.irr ?? 'n/a'}%.
Numeric decision: ${metrics.decision}.

Return a concise investment market note with:
1. Comparable market yield / cap-rate context.
2. Rent demand and vacancy risk.
3. Financing / rate environment.
4. Key risks to verify before purchase.
5. Whether the external market evidence supports or weakens the numeric decision.

Use only public market information and cite sources through Google Search grounding.
`.trim();
}

export async function researchMarketForDeal({
  apiKey,
  deal,
  metrics,
  privacyMode,
}: {
  apiKey: string | undefined;
  deal: Parameters<typeof buildDealMarketResearchPrompt>[0];
  metrics: Parameters<typeof buildDealMarketResearchPrompt>[1];
  privacyMode: DealPrivacyMode;
}): Promise<MarketResearchResult> {
  const checkedAt = new Date().toISOString();
  if (!apiKey?.trim()) {
    return {
      status: 'unavailable',
      text: '',
      sources: [],
      queries: [],
      privacyMode,
      checkedAt,
      warning: 'AI market research is not configured.',
    };
  }

  const prompt = buildDealMarketResearchPrompt(deal, metrics, privacyMode);
  const result = await runGenerateGrounded(apiKey, {
    prompt,
    systemInstruction:
      'You are a careful real-estate market research analyst. Do not provide legal, tax, or financial advice. Be explicit when public evidence is weak.',
  });

  const uniqueSources = result.sources.reduce<MarketResearchSource[]>((sources, source) => {
    if (!sources.some((existing) => existing.uri === source.uri)) sources.push(source);
    return sources;
  }, []);

  if (uniqueSources.length === 0) {
    return {
      status: 'unverified',
      text: result.text,
      sources: [],
      queries: result.queries,
      privacyMode,
      checkedAt,
      warning: 'No grounded sources were returned; market research is not verified.',
    };
  }

  return {
    status: 'verified',
    text: result.text,
    sources: uniqueSources,
    queries: result.queries,
    privacyMode,
    checkedAt,
  };
}
