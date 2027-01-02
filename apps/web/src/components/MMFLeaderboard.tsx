'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  ExternalLink,
  AlertCircle,
  Search,
  X,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import type { MMFRateDTO } from '@salamanda/database';
import { formatExactKES, formatShortDate } from '../lib/formatters';

interface MMFLeaderboardProps {
  rates: MMFRateDTO[];
}

const AMOUNT_PRESETS: Array<{ label: string; value: number }> = [
  { label: '100k', value: 100_000 },
  { label: '500k', value: 500_000 },
  { label: '1M', value: 1_000_000 },
  { label: '5M', value: 5_000_000 },
];

const CANONICAL_MANAGERS: Record<string, string> = {
  'icea asset lion asset management limited': 'ICEA LION Asset Management',
  'icea asset lion asset management': 'ICEA LION Asset Management',
  'icea lion asset management limited': 'ICEA LION Asset Management',
  'icea lion asset management': 'ICEA LION Asset Management',
  'icea lion': 'ICEA LION Asset Management',
  'faulu microfinance bank': 'Faulu Microfinance Bank',
  'faulu microfinance bank limited': 'Faulu Microfinance Bank',
  'faulu bank': 'Faulu Microfinance Bank',
  'mayfair asset managers': 'Mayfair Asset Managers',
  'mayfair asset managers limited': 'Mayfair Asset Managers',
  'absa bank': 'Absa Bank Kenya',
  'absa bank kenya': 'Absa Bank Kenya',
  'absa bank kenya plc': 'Absa Bank Kenya',
  'absa asset management': 'Absa Asset Management',
  'absa asset management limited': 'Absa Asset Management',
  'cic asset management': 'CIC Asset Management',
  'cic asset management limited': 'CIC Asset Management',
  'britam asset managers': 'Britam Asset Managers',
  'britam asset managers limited': 'Britam Asset Managers',
  'britam asset managers (kenya) limited': 'Britam Asset Managers',
  'ncba investment bank': 'NCBA Investment Bank',
  'ncba investment bank limited': 'NCBA Investment Bank',
  'sanlam investments east africa': 'Sanlam Investments East Africa',
  'sanlam investments east africa limited': 'Sanlam Investments East Africa',
  'old mutual investment group': 'Old Mutual Investment Group',
  'old mutual investment group limited': 'Old Mutual Investment Group',
  'genghis capital': 'Genghis Capital',
  'genghis capital limited': 'Genghis Capital',
  'genghis capital ltd': 'Genghis Capital',
  'cytonn asset managers': 'Cytonn Asset Managers',
  'cytonn asset managers limited': 'Cytonn Asset Managers',
  'etica capital': 'Etica Capital',
  'etica capital limited': 'Etica Capital',
  'lofty-corban investments': 'Lofty-Corban Investments',
  'lofty corban investments': 'Lofty-Corban Investments',
  'lofty-corban investments limited': 'Lofty-Corban Investments',
  'kuza asset management': 'Kuza Asset Management',
  'kuza asset management limited': 'Kuza Asset Management',
  'jubilee asset management': 'Jubilee Asset Management',
  'jubilee asset management limited': 'Jubilee Asset Management',
  'madison investment managers': 'Madison Investment Managers',
  'madison investment managers limited': 'Madison Investment Managers',
  'nabo capital': 'Nabo Capital',
  'nabo capital limited': 'Nabo Capital',
  'zimele asset management': 'Zimele Asset Management',
  'zimele asset management limited': 'Zimele Asset Management',
  'orient asset managers': 'Orient Asset Managers',
  'orient asset managers limited': 'Orient Asset Managers',
  'dry associates': 'Dry Associates',
  'dry associates limited': 'Dry Associates',
  'dry associates investment group': 'Dry Associates',
  'co-op trust investment services': 'Co-op Trust Investment Services',
  'co-op trust investment services limited': 'Co-op Trust Investment Services',
  'kcb asset management': 'KCB Asset Management',
  'kcb asset management limited': 'KCB Asset Management',
  'apollo asset management': 'Apollo Asset Management',
  'apollo asset management company limited': 'Apollo Asset Management',
  'enwealth capital': 'Enwealth Capital',
  'enwealth capital limited': 'Enwealth Capital',
  'gulfcap investment bank': 'GulfCap Investment Bank',
  'gulfcap investment bank limited': 'GulfCap Investment Bank',
  'arvocap asset managers': 'Arvocap Asset Managers',
  'arvocap asset managers limited': 'Arvocap Asset Managers',
  'african alliance kenya investment bank': 'African Alliance Kenya',
  'african alliance kenya': 'African Alliance Kenya',
  'standard investment bank': 'Standard Investment Bank',
  'standard investment bank limited': 'Standard Investment Bank',
  'stanbic bank': 'Stanbic Bank Kenya',
  'stanbic bank kenya': 'Stanbic Bank Kenya',
  'stanbic bank kenya limited': 'Stanbic Bank Kenya',
  'amana capital': 'Amana Capital',
  'amana capital limited': 'Amana Capital',
  'genafrica asset managers': 'GenAfrica Asset Managers',
  'genafrica asset managers limited': 'GenAfrica Asset Managers',
};

const PRESERVE_ACRONYMS = new Set([
  'CIC',
  'NCBA',
  'KCB',
  'ICEA',
  'LION',
  'CMA',
  'SIB',
  'PLC',
  'EA',
  'MMF',
  'HF',
  'I&M',
]);

const LOWERCASE_CONNECTORS = new Set(['of', 'and', 'for', 'the', 'in']);

function cleanText(raw: string): string {
  return raw
    .replace(/[\u00a0\u200b\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeManagerName(raw: string): string {
  const cleaned = cleanText(raw);
  if (!cleaned) return '';

  const key = cleaned.toLowerCase();
  if (CANONICAL_MANAGERS[key]) {
    return CANONICAL_MANAGERS[key];
  }

  // Fallback: normalize stray lowercase words while preserving known acronyms and mixed-case brands
  const words = cleaned.split(' ').map((word, index) => {
    const upper = word.toUpperCase();
    if (PRESERVE_ACRONYMS.has(upper)) return upper;
    if (index > 0 && LOWERCASE_CONNECTORS.has(word.toLowerCase())) {
      return word.toLowerCase();
    }
    // Preserve intentional internal capitals like GenAfrica or Co-op
    if (/[A-Z]/.test(word.slice(1)) && /[a-z]/.test(word)) {
      return word;
    }
    if (word.includes('-')) {
      return word
        .split('-')
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part))
        .join('-');
    }
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });

  return words.join(' ').replace(/\s+(Limited|Ltd\.?)$/i, '');
}

function formatFreshnessDate(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return formatShortDate(isoDate);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Africa/Nairobi',
  });
}

export function MMFLeaderboard({ rates }: MMFLeaderboardProps) {
  const [testAmount, setTestAmount] = useState<number>(1_000_000);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isStale, setIsStale] = useState<boolean>(false);

  const normalizedRates = useMemo(
    () =>
      rates.map((fund, index) => ({
        ...fund,
        rank: index + 1,
        displayFundName: cleanText(fund.fundName),
        displayManagerName: normalizeManagerName(fund.managerName),
      })),
    [rates]
  );

  const hasMinDeposit = useMemo(
    () => normalizedRates.some((fund) => fund.minInvestmentKES !== null),
    [normalizedRates]
  );

  const latestRateDate = useMemo(() => {
    let latestIso: string | null = null;
    let latestMs = -Infinity;
    for (const fund of normalizedRates) {
      const ms = new Date(fund.rateDate).getTime();
      if (!Number.isNaN(ms) && ms > latestMs) {
        latestMs = ms;
        latestIso = fund.rateDate;
      }
    }
    return latestIso;
  }, [normalizedRates]);

  useEffect(() => {
    if (!latestRateDate) {
      setIsStale(false);
      return;
    }
    const latestMs = new Date(latestRateDate).getTime();
    if (Number.isNaN(latestMs)) {
      setIsStale(false);
      return;
    }
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    setIsStale(Date.now() - latestMs > sevenDaysMs);
  }, [latestRateDate]);

  const filteredRates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return normalizedRates;
    return normalizedRates.filter(
      (fund) =>
        fund.displayFundName.toLowerCase().includes(q) ||
        fund.displayManagerName.toLowerCase().includes(q) ||
        fund.managerName.toLowerCase().includes(q)
    );
  }, [normalizedRates, searchQuery]);

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
      {/* Header & Interactive Controls */}
      <div className="p-4 sm:p-6 border-b border-border space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <TrendingUp className="text-primary size-5 shrink-0" />
              <h2 className="font-semibold text-base sm:text-lg text-foreground leading-snug">
                Kenyan Money Market Funds Leaderboard
              </h2>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Published effective annual yields across CMA-licensed Collective Investment Schemes,
              net of 15% WHT.
            </p>
          </div>

          {latestRateDate && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-mono shrink-0 self-start ${
                isStale
                  ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'border-emerald-300/80 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300'
              }`}
              title={
                isStale
                  ? 'Latest published observation date is older than 7 days'
                  : 'Latest observation date across listed MMFs'
              }
            >
              {isStale ? (
                <AlertTriangle size={12} className="shrink-0" />
              ) : (
                <Clock size={12} className="shrink-0" />
              )}
              <span>Updated {formatFreshnessDate(latestRateDate)}</span>
              {isStale && <span className="font-semibold">· &gt;7d old</span>}
            </div>
          )}
        </div>

        {/* Search + KES Test Amount + Presets */}
        {rates.length > 0 && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
            {/* Search Input */}
            <div className="relative w-full lg:max-w-xs min-w-0">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by fund or manager..."
                aria-label="Filter Money Market Funds by fund or manager name"
                className="h-9 w-full rounded border border-border bg-background pl-8 pr-8 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Test Amount + Quick Presets */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  Test Amount:
                </span>
                <div className="relative flex-1 sm:flex-initial">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground pointer-events-none">
                    KES
                  </span>
                  <input
                    type="number"
                    min={1000}
                    value={testAmount}
                    onChange={(e) => setTestAmount(Math.max(0, Number(e.target.value)))}
                    aria-label="Test investment amount in KES"
                    className="h-9 pl-10 pr-3 rounded border border-border bg-background text-xs font-mono w-full sm:w-36 outline-none focus:ring-1 focus:ring-primary"
                    step="100000"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 sm:flex items-center gap-1.5">
                {AMOUNT_PRESETS.map((preset) => {
                  const isActive = testAmount === preset.value;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setTestAmount(preset.value)}
                      className={`h-8 sm:h-9 px-2.5 rounded text-xs font-mono font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-secondary-foreground hover:bg-muted'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Empty States, Mobile Cards, or Desktop Table */}
      {rates.length === 0 ? (
        <div className="p-8 text-center space-y-2">
          <AlertCircle className="size-6 text-muted-foreground mx-auto" />
          <p className="text-sm font-medium text-foreground">
            Daily CMA Money Market Fund rates are pending the next official sync.
          </p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Salamanda only lists published rates with explicit observation dates and primary source
            links. Check sync status on{' '}
            <Link href="/sources" className="text-primary underline">
              Sources &amp; freshness
            </Link>
            .
          </p>
        </div>
      ) : filteredRates.length === 0 ? (
        <div className="p-8 text-center space-y-2">
          <Search className="size-5 text-muted-foreground mx-auto" />
          <p className="text-sm font-medium text-foreground">
            No Money Market Funds match &ldquo;{searchQuery.trim()}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mt-1 inline-flex items-center gap-1 px-3 py-1.5 rounded border border-border bg-background text-xs font-medium text-foreground hover:bg-muted cursor-pointer"
          >
            Clear filter
          </button>
        </div>
      ) : (
        <>
          {/* Native Mobile Card View (< 768px) */}
          <div className="md:hidden divide-y divide-border">
            {filteredRates.map((fund) => {
              const netReturn = Math.round((testAmount * fund.netEffectiveRate) / 100);
              return (
                <article key={fund.fundSlug} className="p-4 space-y-3">
                  {/* Top Row: Rank, Fund Name, Manager, Source */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="inline-flex items-center justify-center rounded bg-secondary/80 border border-border px-1.5 py-0.5 font-mono text-[11px] font-bold text-muted-foreground shrink-0 mt-0.5">
                        #{fund.rank}
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-foreground leading-snug break-words">
                          {fund.displayFundName}
                        </h3>
                        <p className="text-[11px] text-muted-foreground mt-0.5 break-words">
                          {fund.displayManagerName}
                        </p>
                      </div>
                    </div>

                    {fund.sourceUrl && (
                      <a
                        href={fund.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[10px] font-medium text-primary hover:bg-muted shrink-0"
                      >
                        Source <ExternalLink size={10} />
                      </a>
                    )}
                  </div>

                  {/* 3-Column Metrics Mini-Grid */}
                  <div className="grid grid-cols-3 gap-2 rounded-md border border-border bg-muted/30 p-2.5">
                    <div className="min-w-0">
                      <div className="text-[9.5px] font-mono uppercase text-muted-foreground leading-tight">
                        Net Yield
                      </div>
                      <div className="mt-1 font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {fund.netEffectiveRate.toFixed(2)}%
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div className="text-[9.5px] font-mono uppercase text-muted-foreground leading-tight">
                        Gross EAR
                      </div>
                      <div className="mt-1 font-mono font-semibold text-xs sm:text-sm text-foreground tabular-nums">
                        {fund.effectiveAnnualRate.toFixed(2)}%
                      </div>
                    </div>

                    <div className="min-w-0 text-right">
                      <div className="text-[9.5px] font-mono uppercase text-muted-foreground leading-tight">
                        Est. Net / Yr
                      </div>
                      <div className="mt-1 font-mono font-semibold text-[11px] sm:text-xs text-foreground tabular-nums truncate">
                        +{formatExactKES(netReturn)}
                      </div>
                    </div>
                  </div>

                  {/* Subtle Footer Metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-muted-foreground">
                    <span>Rate date: {formatShortDate(fund.rateDate)}</span>
                    {hasMinDeposit && fund.minInvestmentKES !== null && (
                      <span>Min. deposit: {formatExactKES(fund.minInvestmentKES)}</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Clean Desktop Table (>= 768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-secondary/40 font-mono uppercase text-[10px] text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-5 py-3 w-12">Rank</th>
                  <th className="px-4 py-3">Fund / Manager</th>
                  <th className="px-4 py-3">Effective Annual Rate</th>
                  <th className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-semibold">
                    Net Yield (After 15% WHT)
                  </th>
                  <th className="px-4 py-3">Est. Net Annual Return</th>
                  {hasMinDeposit && <th className="px-4 py-3">Min. Deposit</th>}
                  <th className="px-4 py-3 text-right">Rate Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRates.map((fund) => {
                  const netReturn = Math.round((testAmount * fund.netEffectiveRate) / 100);
                  return (
                    <tr key={fund.fundSlug} className="hover:bg-secondary/20 transition-colors">
                      <td className="px-5 py-3 font-mono font-bold text-muted-foreground">
                        #{fund.rank}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-foreground">{fund.displayFundName}</p>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span>{fund.displayManagerName}</span>
                          {fund.sourceUrl && (
                            <a
                              href={fund.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-primary hover:underline"
                            >
                              Source <ExternalLink size={10} />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-sm text-foreground tabular-nums">
                        {fund.effectiveAnnualRate.toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {fund.netEffectiveRate.toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 font-mono font-medium text-foreground tabular-nums">
                        +{formatExactKES(netReturn)}
                      </td>
                      {hasMinDeposit && (
                        <td className="px-4 py-3 font-mono text-muted-foreground tabular-nums">
                          {fund.minInvestmentKES !== null
                            ? formatExactKES(fund.minInvestmentKES)
                            : '—'}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right font-mono text-[10px] text-muted-foreground whitespace-nowrap">
                        {formatShortDate(fund.rateDate)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
