import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { and, asc, desc, eq, gt, gte } from 'drizzle-orm';
import * as schema from './schema';
import { INITIAL_ASSETS, MACRO_METRICS } from './seed-data';
import { INSTITUTIONAL_PLAYERS } from './seed/institutional-players';
import {
  Asset,
  AssetFilterOptions,
  MacroMetrics,
  AutopsyReport,
  InstitutionalPlayer,
  InstitutionalAllocator,
  DealPipelineOpportunity,
} from '@salamanda/shared-types';
import { calculateNetYield, calculateTaxEquivalentYield, getKenyanBondWhtPercent } from './finance';

export * from './schema';
export * from './finance';
export * from './seed-data';
export * from './seed/institutional-players';

const connectionString = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || '';

export const isDbConfigured = Boolean(connectionString) && !connectionString.includes('placeholder');

export const sql = isDbConfigured ? neon(connectionString) : null;
export const db = sql ? drizzle(sql, { schema }) : null;

// ─── CAPITAL MARKETS SERIALIZABLE DTOs ────────────────────────────────────────

export interface BondDTO {
  id: string;
  issueNumber: string;
  bondType: 'IFB' | 'FXD' | 'TBILL';
  couponRate: number;
  issueDate: string;
  maturityDate: string;
  tenorYears: number;
  remainingTenorYears: number;
  isTaxExempt: boolean;
  withholdingTaxPercent: number;
  cleanPrice: number | null;
  dirtyPrice: number | null;
  yieldToMaturity: number | null;
  netYield: number | null;
  taxEquivalentYield: number | null;
  modifiedDuration: number | null;
  convexity: number | null;
  lastTradedDate: string | null;
  volumeTradedKES: number | null;
  sourceTitle: string | null;
  sourceUrl: string | null;
  updatedAt: string;
}

export interface TBillAuctionDTO {
  id: string;
  issueNumber: string;
  tenorDays: number;
  auctionDate: string;
  valueDate: string;
  maturityDate: string;
  weightedAverageRate: number;
  withholdingTaxPercent: number;
  netRate: number;
  amountOfferedKES: number | null;
  bidsReceivedKES: number | null;
  amountAcceptedKES: number | null;
  sourceTitle: string | null;
  sourceUrl: string | null;
}

export interface MMFRateDTO {
  id: string;
  fundSlug: string;
  fundName: string;
  managerName: string;
  dailyRate: number;
  effectiveAnnualRate: number;
  withholdingTaxPercent: number;
  netEffectiveRate: number;
  minInvestmentKES: number | null;
  managementFeePercent: number | null;
  assetUnderManagementKES: number | null;
  currency: string;
  rateDate: string;
  sourceTitle: string | null;
  sourceUrl: string | null;
}

export interface CorporateActionDTO {
  id: string;
  ticker: string;
  companyName: string;
  actionType: string;
  amountPerShare: number;
  currency: string;
  announcementDate: string | null;
  lastDayToRegister: string | null;
  bookClosureDate: string;
  paymentDate: string | null;
  withholdingTaxPercent: number;
  nonResidentWhtPercent: number;
  netPayoutPerShare: number;
  nonResidentNetPayoutPerShare: number;
  sourceTitle: string | null;
  sourceUrl: string | null;
}

export interface MacroBenchmarkDTO {
  id: string;
  recordDate: string;
  cbkCentralBankRate: number | null;
  interbankRate: number | null;
  inflationRate: number | null;
  tbill91Day: number | null;
  tbill182Day: number | null;
  tbill364Day: number | null;
  usdKesRate: number | null;
  sourceTitle: string | null;
  sourceUrl: string | null;
}

export interface IngestionRunDTO {
  id: string;
  pipeline: string;
  status: string;
  recordsUpserted: number;
  sourceUrl: string | null;
  notes: string | null;
  ranAt: string;
}

export interface GazetteNoticeDTO {
  id: string;
  noticeNumber: string;
  issueRef: string;
  category: string;
  county: string;
  title: string;
  summary: string;
  amountKes: number | null;
  sourceUrl: string;
  publishedAt: string;
  scrapedAt: string;
}

function toNum(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

// ─── CAPITAL MARKETS LIVE POSTGRES QUERIES ────────────────────────────────────

export async function getActiveBonds(bondType?: 'IFB' | 'FXD' | 'TBILL'): Promise<BondDTO[]> {
  if (!db) return [];

  const now = new Date();
  const conditions = [eq(schema.bonds.isActive, true), gt(schema.bonds.maturityDate, now)];
  if (bondType) {
    conditions.push(eq(schema.bonds.bondType, bondType));
  }

  const rows = await db
    .select()
    .from(schema.bonds)
    .where(and(...conditions))
    .orderBy(desc(schema.bonds.taxEquivalentYield), asc(schema.bonds.maturityDate));

  return rows.map((row) => {
    const tenorYears = Number(row.tenorYears);
    const wht =
      toNum(row.withholdingTaxPercent) ??
      getKenyanBondWhtPercent(row.bondType, tenorYears, row.isTaxExempt);
    const ytm = toNum(row.yieldToMaturity);
    const netYield = ytm !== null ? calculateNetYield(ytm, wht) : null;
    const tey =
      toNum(row.taxEquivalentYield) ??
      (ytm !== null ? calculateTaxEquivalentYield(ytm, wht, 15) : null);
    const remainingMs = Math.max(0, row.maturityDate.getTime() - now.getTime());
    const remainingTenorYears = Number((remainingMs / (365.25 * 24 * 60 * 60 * 1000)).toFixed(1));

    return {
      id: row.id,
      issueNumber: row.issueNumber,
      bondType: (row.bondType as 'IFB' | 'FXD' | 'TBILL') || 'FXD',
      couponRate: Number(row.couponRate),
      issueDate: row.issueDate.toISOString(),
      maturityDate: row.maturityDate.toISOString(),
      tenorYears,
      remainingTenorYears,
      isTaxExempt: row.isTaxExempt || wht === 0,
      withholdingTaxPercent: wht,
      cleanPrice: toNum(row.cleanPrice),
      dirtyPrice: toNum(row.dirtyPrice),
      yieldToMaturity: ytm,
      netYield,
      taxEquivalentYield: tey,
      modifiedDuration: toNum(row.modifiedDuration),
      convexity: toNum(row.convexity),
      lastTradedDate: row.lastTradedDate ? row.lastTradedDate.toISOString() : null,
      volumeTradedKES: row.volumeTradedKES ?? null,
      sourceTitle: row.sourceTitle ?? null,
      sourceUrl: row.sourceUrl ?? null,
      updatedAt: row.updatedAt.toISOString(),
    };
  });
}

export async function getLatestTBillAuctions(limit = 12): Promise<TBillAuctionDTO[]> {
  if (!db) return [];

  const rows = await db
    .select()
    .from(schema.tbillAuctions)
    .orderBy(desc(schema.tbillAuctions.auctionDate), asc(schema.tbillAuctions.tenorDays))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    issueNumber: row.issueNumber,
    tenorDays: row.tenorDays,
    auctionDate: row.auctionDate.toISOString(),
    valueDate: row.valueDate.toISOString(),
    maturityDate: row.maturityDate.toISOString(),
    weightedAverageRate: Number(row.weightedAverageRate),
    withholdingTaxPercent: Number(row.withholdingTaxPercent),
    netRate: Number(row.netRate),
    amountOfferedKES: row.amountOfferedKES ?? null,
    bidsReceivedKES: row.bidsReceivedKES ?? null,
    amountAcceptedKES: row.amountAcceptedKES ?? null,
    sourceTitle: row.sourceTitle ?? null,
    sourceUrl: row.sourceUrl ?? null,
  }));
}

export async function getLatestMMFRates(): Promise<MMFRateDTO[]> {
  if (!db) return [];

  const rows = await db
    .select()
    .from(schema.mmfRates)
    .orderBy(desc(schema.mmfRates.rateDate), desc(schema.mmfRates.effectiveAnnualRate))
    .limit(200);

  // Deduplicate by fundSlug, keeping only the most recent rateDate per fund
  const latestByFund = new Map<string, MMFRateDTO>();
  for (const row of rows) {
    if (latestByFund.has(row.fundSlug)) continue;
    const ear = Number(row.effectiveAnnualRate);
    const wht = Number(row.withholdingTaxPercent);
    latestByFund.set(row.fundSlug, {
      id: row.id,
      fundSlug: row.fundSlug,
      fundName: row.fundName,
      managerName: row.managerName,
      dailyRate: Number(row.dailyRate),
      effectiveAnnualRate: ear,
      withholdingTaxPercent: wht,
      netEffectiveRate: toNum(row.netEffectiveRate) ?? calculateNetYield(ear, wht),
      minInvestmentKES: row.minInvestmentKES ?? null,
      managementFeePercent: toNum(row.managementFeePercent),
      assetUnderManagementKES: row.assetUnderManagementKES ?? null,
      currency: row.currency,
      rateDate: row.rateDate.toISOString(),
      sourceTitle: row.sourceTitle ?? null,
      sourceUrl: row.sourceUrl ?? null,
    });
  }

  return Array.from(latestByFund.values()).sort(
    (a, b) => b.effectiveAnnualRate - a.effectiveAnnualRate
  );
}

export async function getUpcomingDividends(includePastDays = 30): Promise<CorporateActionDTO[]> {
  if (!db) return [];

  const cutoff = new Date(Date.now() - includePastDays * 24 * 60 * 60 * 1000);
  const rows = await db
    .select()
    .from(schema.corporateActions)
    .where(gte(schema.corporateActions.bookClosureDate, cutoff))
    .orderBy(asc(schema.corporateActions.bookClosureDate));

  return rows.map((row) => {
    const amount = Number(row.amountPerShare);
    const residentWht = Number(row.withholdingTaxPercent);
    const nonResidentWht = Number(row.nonResidentWhtPercent);
    return {
      id: row.id,
      ticker: row.ticker,
      companyName: row.companyName,
      actionType: row.actionType,
      amountPerShare: amount,
      currency: row.currency,
      announcementDate: row.announcementDate ? row.announcementDate.toISOString() : null,
      lastDayToRegister: row.lastDayToRegister ? row.lastDayToRegister.toISOString() : null,
      bookClosureDate: row.bookClosureDate.toISOString(),
      paymentDate: row.paymentDate ? row.paymentDate.toISOString() : null,
      withholdingTaxPercent: residentWht,
      nonResidentWhtPercent: nonResidentWht,
      netPayoutPerShare:
        toNum(row.netPayoutPerShare) ?? Number((amount * (1 - residentWht / 100)).toFixed(2)),
      nonResidentNetPayoutPerShare: Number((amount * (1 - nonResidentWht / 100)).toFixed(2)),
      sourceTitle: row.sourceTitle ?? null,
      sourceUrl: row.sourceUrl ?? null,
    };
  });
}

export async function getLatestMacroBenchmark(): Promise<MacroBenchmarkDTO | null> {
  if (!db) return null;

  const rows = await db
    .select()
    .from(schema.macroBenchmarks)
    .orderBy(desc(schema.macroBenchmarks.recordDate))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    id: row.id,
    recordDate: row.recordDate.toISOString(),
    cbkCentralBankRate: toNum(row.cbkCentralBankRate),
    interbankRate: toNum(row.interbankRate),
    inflationRate: toNum(row.inflationRate),
    tbill91Day: toNum(row.tbill91Day),
    tbill182Day: toNum(row.tbill182Day),
    tbill364Day: toNum(row.tbill364Day),
    usdKesRate: toNum(row.usdKesRate),
    sourceTitle: row.sourceTitle ?? null,
    sourceUrl: row.sourceUrl ?? null,
  };
}

export async function getRecentIngestionRuns(limit = 20): Promise<IngestionRunDTO[]> {
  if (!db) return [];

  const rows = await db
    .select()
    .from(schema.ingestionRuns)
    .orderBy(desc(schema.ingestionRuns.ranAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    pipeline: row.pipeline,
    status: row.status,
    recordsUpserted: row.recordsUpserted,
    sourceUrl: row.sourceUrl ?? null,
    notes: row.notes ?? null,
    ranAt: row.ranAt.toISOString(),
  }));
}

export async function getLatestGazetteNotices(limit = 100): Promise<GazetteNoticeDTO[]> {
  if (!db) return [];

  const rows = await db
    .select()
    .from(schema.gazetteNotices)
    .orderBy(desc(schema.gazetteNotices.publishedAt), desc(schema.gazetteNotices.scrapedAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    noticeNumber: row.noticeNumber,
    issueRef: row.issueRef,
    category: row.category,
    county: row.county,
    title: row.title,
    summary: row.summary,
    amountKes: row.amountKes ?? null,
    sourceUrl: row.sourceUrl,
    publishedAt: row.publishedAt.toISOString(),
    scrapedAt: row.scrapedAt.toISOString(),
  }));
}

// ─── LEGACY ASSET QUERIES (ARCHIVED ROUTES ONLY) ──────────────────────────────

export async function getAssets(filter?: AssetFilterOptions): Promise<Asset[]> {
  let results = [...INITIAL_ASSETS];

  if (filter) {
    if (filter.assetClass && filter.assetClass !== 'ALL') {
      results = results.filter((a) => a.assetClass === filter.assetClass);
    }
    if (filter.sector && filter.sector !== 'ALL') {
      results = results.filter((a) => a.sector === filter.sector);
    }
    if (filter.status && filter.status !== 'ALL') {
      results = results.filter((a) => a.status === filter.status);
    }
    if (filter.cause && filter.cause !== 'ALL') {
      results = results.filter(
        (a) =>
          a.autopsy?.primaryCause === filter.cause ||
          a.autopsy?.contributingFactors.includes(filter.cause as any)
      );
    }
    if (filter.county) {
      results = results.filter((a) =>
        a.county.toLowerCase().includes(filter.county!.toLowerCase())
      );
    }
    if (filter.search) {
      const q = filter.search.toLowerCase();
      results = results.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q) ||
          a.subsector.toLowerCase().includes(q) ||
          a.county.toLowerCase().includes(q)
      );
    }
  }

  return results;
}

export async function getAssetBySlug(slug: string): Promise<Asset | null> {
  const asset = INITIAL_ASSETS.find((a) => a.slug === slug);
  return asset || null;
}

export async function getMacroMetrics(): Promise<MacroMetrics> {
  return MACRO_METRICS;
}

export async function getAutopsies(): Promise<{ asset: Asset; autopsy: AutopsyReport }[]> {
  return INITIAL_ASSETS.filter((a) => a.autopsy !== undefined).map((a) => ({
    asset: a,
    autopsy: a.autopsy!,
  }));
}

export async function getInstitutionalPlayers(): Promise<InstitutionalPlayer[]> {
  return INSTITUTIONAL_PLAYERS;
}

export async function getInstitutionalPlayerBySlug(slug: string): Promise<InstitutionalPlayer | null> {
  const player = INSTITUTIONAL_PLAYERS.find((p) => p.slug === slug);
  return player || null;
}

export async function getInstitutionalAllocators(): Promise<InstitutionalAllocator[]> {
  return [];
}

export async function getAllocatorBySlug(_slug: string): Promise<InstitutionalAllocator | null> {
  return null;
}

export async function getDealPipeline(): Promise<DealPipelineOpportunity[]> {
  return [];
}

export async function getDealOpportunityBySlug(_slug: string): Promise<DealPipelineOpportunity | null> {
  return null;
}
