import React from 'react';
import Link from 'next/link';
import {
  Landmark,
  TrendingUp,
  ShieldCheck,
  Percent,
  ArrowRight,
  Scale,
} from 'lucide-react';
import {
  getActiveBonds,
  getLatestMMFRates,
  getLatestMacroBenchmark,
  getLatestTBillAuctions,
} from '@salamanda/database';
import { BondPricingExplorer } from '../components/BondPricingExplorer';
import { MMFLeaderboard } from '../components/MMFLeaderboard';
import { formatShortDate } from '../lib/formatters';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [bonds, mmfRates, macro, tbillAuctions] = await Promise.all([
    getActiveBonds(),
    getLatestMMFRates(),
    getLatestMacroBenchmark(),
    getLatestTBillAuctions(3),
  ]);

  const topMMF = mmfRates[0] ?? null;
  const topIFB =
    bonds
      .filter((b) => b.bondType === 'IFB')
      .sort((a, b) => (b.taxEquivalentYield ?? b.couponRate) - (a.taxEquivalentYield ?? a.couponRate))[0] ??
    null;
  const tbill364 =
    tbillAuctions.find((a) => a.tenorDays === 364)?.weightedAverageRate ??
    macro?.tbill364Day ??
    null;

  return (
    <div className="space-y-8">
      {/* Editorial Broadsheet Page Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-foreground/80 pb-6">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-primary font-semibold">
            <span>SALAMANDA · FREE KENYA REAL-ECONOMY &amp; GAZETTE DISPATCH</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground mt-1.5">
            Kenya Markets, Yields &amp; Gazette Ledger
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 max-w-2xl">
            Source-verified CBK Treasury Bills, Tax-Equivalent IFB spreads, CMA-licensed MMFs, NSE
            dividend schedules, corporate autopsies, and Kenya Gazette notices — free to read.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/gazette"
            className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            Kenya Gazette Desk
            <ArrowRight size={12} />
          </Link>
          <Link
            href="/compare"
            className="inline-flex items-center gap-1.5 rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
          >
            <Scale size={13} />
            Compare Net Yields
            <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      {/* Institutional Capital Metric Strip (100% DB-backed, never hardcoded) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>CBK Policy Rate (CBR)</span>
            <Landmark size={15} className="text-primary" />
          </div>
          <div
            className={`text-2xl font-mono font-bold tabular-nums ${
              macro?.cbkCentralBankRate !== null && macro?.cbkCentralBankRate !== undefined
                ? 'text-foreground'
                : 'text-muted-foreground'
            }`}
          >
            {macro?.cbkCentralBankRate !== null && macro?.cbkCentralBankRate !== undefined
              ? `${macro.cbkCentralBankRate.toFixed(2)}%`
              : '—'}
          </div>
          <p className="text-[10px] text-muted-foreground font-mono">
            {macro ? `As of ${formatShortDate(macro.recordDate)}` : 'Pending CBK macro update'}
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>Top MMF Effective Yield</span>
            <TrendingUp size={15} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <div
            className={`text-2xl font-mono font-bold tabular-nums ${
              topMMF ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
            }`}
          >
            {topMMF ? `${topMMF.effectiveAnnualRate.toFixed(2)}%` : '—'}
          </div>
          <p className="text-[10px] text-muted-foreground font-mono truncate">
            {topMMF
              ? `${topMMF.fundName} · Net ${topMMF.netEffectiveRate.toFixed(2)}%`
              : 'Pending CMA MMF feed'}
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>Peak IFB Tax-Equivalent</span>
            <ShieldCheck size={15} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <div
            className={`text-2xl font-mono font-bold tabular-nums ${
              topIFB?.taxEquivalentYield !== null && topIFB?.taxEquivalentYield !== undefined
                ? 'text-foreground'
                : 'text-muted-foreground'
            }`}
          >
            {topIFB?.taxEquivalentYield !== null && topIFB?.taxEquivalentYield !== undefined
              ? `${topIFB.taxEquivalentYield.toFixed(2)}%`
              : '—'}
          </div>
          <p className="text-[10px] text-muted-foreground font-mono">
            {topIFB ? `${topIFB.issueNumber} · 0% Tax-Exempt` : 'Pending CBK bond feed'}
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-5 space-y-2">
          <div className="flex items-center justify-between text-muted-foreground text-xs">
            <span>364-Day T-Bill (Gross)</span>
            <Percent size={15} className="text-primary" />
          </div>
          <div
            className={`text-2xl font-mono font-bold tabular-nums ${
              tbill364 !== null ? 'text-foreground' : 'text-muted-foreground'
            }`}
          >
            {tbill364 !== null ? `${tbill364.toFixed(2)}%` : '—'}
          </div>
          <p className="text-[10px] text-muted-foreground font-mono">
            {tbill364 !== null
              ? `Net: ${(tbill364 * 0.85).toFixed(2)}% (after 15% WHT)`
              : 'Pending CBK auction feed'}
          </p>
        </div>
      </div>

      {/* Primary Tool: Sovereign Bond & IFB Pricing Engine */}
      <section className="space-y-3">
        <BondPricingExplorer bonds={bonds} />
      </section>

      {/* Secondary Tool: Daily MMF Leaderboard */}
      <section className="space-y-3">
        <MMFLeaderboard rates={mmfRates} />
      </section>
    </div>
  );
}
