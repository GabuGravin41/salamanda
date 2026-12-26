'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Landmark,
  ArrowUpRight,
  ShieldCheck,
  Printer,
  SlidersHorizontal,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import type { BondDTO } from '@salamanda/database';
import { formatExactKES, formatShortDate } from '../lib/formatters';
import { escapeHtml } from '../lib/escape-html';

interface BondPricingExplorerProps {
  bonds: BondDTO[];
}

export function BondPricingExplorer({ bonds }: BondPricingExplorerProps) {
  const [filterType, setFilterType] = useState<'ALL' | 'IFB' | 'FXD'>('ALL');
  const [investmentKES, setInvestmentKES] = useState<number>(10_000_000);
  const [selectedBond, setSelectedBond] = useState<BondDTO | null>(null);

  const filteredBonds = useMemo(() => {
    if (filterType === 'ALL') return bonds;
    return bonds.filter((b) => b.bondType === filterType);
  }, [bonds, filterType]);

  const calculateAnnualReturn = (bond: BondDTO, amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    const rate = bond.netYield ?? bond.couponRate * (1 - bond.withholdingTaxPercent / 100);
    return Math.round((amount * rate) / 100);
  };

  const openPrintablePitch = (bond: BondDTO) => {
    const netAnnual = calculateAnnualReturn(bond, investmentKES);
    const semiAnnual = Math.round(netAnnual / 2);
    const whtLabel = bond.isTaxExempt
      ? '0% Tax-Exempt (Infrastructure Bond)'
      : `${bond.withholdingTaxPercent}% Withholding Tax`;
    const asOf = formatShortDate(bond.lastTradedDate || bond.updatedAt);
    const preparedDate = new Date().toLocaleDateString('en-KE', { dateStyle: 'medium' });

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(bond.issueNumber)} — Salamanda Allocation Brief</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; max-width: 780px; margin: 32px auto; padding: 0 24px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 24px; }
    .eyebrow { font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #047857; font-weight: 700; }
    h1 { margin: 4px 0 0; font-size: 24px; }
    .meta { font-size: 12px; color: #475569; text-align: right; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 24px; }
    .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; }
    .card-label { font-size: 11px; color: #64748b; text-transform: uppercase; }
    .card-value { font-size: 20px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .highlight { background: #ecfdf5; border-color: #6ee7b7; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f8fafc; font-size: 11px; text-transform: uppercase; color: #475569; }
    .footer { font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    @media print { body { margin: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="eyebrow">Salamanda Capital Markets · Client Allocation Brief</div>
      <h1>${escapeHtml(bond.issueNumber)}</h1>
    </div>
    <div class="meta">
      <div>Prepared: ${escapeHtml(preparedDate)}</div>
      <div>Market Data As Of: ${escapeHtml(asOf)}</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="card-label">Proposed Principal</div>
      <div class="card-value">${escapeHtml(formatExactKES(investmentKES))}</div>
    </div>
    <div class="card highlight">
      <div class="card-label">Tax-Equivalent Yield (15% Basis)</div>
      <div class="card-value">${escapeHtml(bond.taxEquivalentYield !== null ? `${bond.taxEquivalentYield.toFixed(2)}%` : 'N/A')}</div>
    </div>
    <div class="card">
      <div class="card-label">Est. Net Annual Cashflow</div>
      <div class="card-value">${escapeHtml(formatExactKES(netAnnual))}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr><th>Security Attribute</th><th>Value</th></tr>
    </thead>
    <tbody>
      <tr><td>Bond Type</td><td>${escapeHtml(bond.bondType)}</td></tr>
      <tr><td>Tax Treatment</td><td>${escapeHtml(whtLabel)}</td></tr>
      <tr><td>Coupon Rate (Gross)</td><td>${escapeHtml(bond.couponRate.toFixed(2))}% p.a.</td></tr>
      <tr><td>Gross Yield to Maturity (YTM)</td><td>${escapeHtml(bond.yieldToMaturity !== null ? `${bond.yieldToMaturity.toFixed(2)}%` : 'Not supplied')}</td></tr>
      <tr><td>Net Effective Yield (After WHT)</td><td>${escapeHtml(bond.netYield !== null ? `${bond.netYield.toFixed(2)}%` : 'Not supplied')}</td></tr>
      <tr><td>Clean / Dirty Price (per 100)</td><td>${escapeHtml(bond.cleanPrice !== null ? bond.cleanPrice.toFixed(2) : 'N/A')} / ${escapeHtml(bond.dirtyPrice !== null ? bond.dirtyPrice.toFixed(2) : 'N/A')}</td></tr>
      <tr><td>Maturity Date (Remaining Tenor)</td><td>${escapeHtml(formatShortDate(bond.maturityDate))} (${escapeHtml(bond.remainingTenorYears)} yrs)</td></tr>
      <tr><td>Estimated Semi-Annual Net Payout</td><td>${escapeHtml(formatExactKES(semiAnnual))} every 6 months</td></tr>
    </tbody>
  </table>

  <div class="footer">
    <p><strong>Source Attribution:</strong> ${escapeHtml(bond.sourceTitle || 'CBK / NSE Secondary Market Data')}${bond.sourceUrl ? ` (${escapeHtml(bond.sourceUrl)})` : ''}.</p>
    <p><strong>Disclaimer:</strong> Indicative net-yield analysis based on published Kenyan Income Tax Act WHT rates (0% IFB, 10% FXD ≥10yr, 15% FXD &lt;10yr). Secondary market execution via DhowCSD or CMA-licensed brokers incurs statutory levies and brokerage fees. Verify live quotes before execution.</p>
  </div>
  <script>window.onload = () => window.print();</script>
</body>
</html>`;

    const pitchWindow = window.open('', '_blank', 'width=860,height=900');
    if (pitchWindow) {
      pitchWindow.document.open();
      pitchWindow.document.write(html);
      pitchWindow.document.close();
    }
  };

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
      {/* Header & Controls */}
      <div className="p-6 border-b border-border space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Landmark className="text-emerald-500 size-5" />
              <h2 className="font-semibold text-lg text-foreground">
                Sovereign Bond & IFB Pricing Engine
              </h2>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Active CBK/NSE bonds normalized to 15% WHT Tax-Equivalent Yield (0% IFB · 10% FXD ≥10yr · 15% FXD &lt;10yr).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Allocation:</span>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground">
                KES
              </span>
              <input
                type="number"
                min={50000}
                value={investmentKES}
                onChange={(e) => setInvestmentKES(Math.max(0, Number(e.target.value)))}
                className="h-8 pl-10 pr-3 rounded border border-border bg-background text-xs font-mono w-36 outline-none focus:ring-1 focus:ring-primary"
                step="500000"
              />
            </div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <SlidersHorizontal size={14} className="text-muted-foreground mr-1" />
          <button
            type="button"
            onClick={() => setFilterType('ALL')}
            className={`px-3 py-1 text-xs rounded font-medium transition-colors cursor-pointer ${
              filterType === 'ALL'
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-secondary-foreground hover:bg-muted'
            }`}
          >
            All Active Bonds ({bonds.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('IFB')}
            className={`px-3 py-1 text-xs rounded font-medium transition-colors cursor-pointer ${
              filterType === 'IFB'
                ? 'bg-emerald-600 text-white'
                : 'bg-secondary text-secondary-foreground hover:bg-muted'
            }`}
          >
            Tax-Free IFBs ({bonds.filter((b) => b.bondType === 'IFB').length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('FXD')}
            className={`px-3 py-1 text-xs rounded font-medium transition-colors cursor-pointer ${
              filterType === 'FXD'
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-secondary-foreground hover:bg-muted'
            }`}
          >
            Fixed Coupon FXDs ({bonds.filter((b) => b.bondType === 'FXD').length})
          </button>
        </div>
      </div>

      {/* Pricing Table or Honest Empty State */}
      {filteredBonds.length === 0 ? (
        <div className="p-8 text-center space-y-2">
          <AlertCircle className="size-6 text-muted-foreground mx-auto" />
          <p className="text-sm font-medium text-foreground">
            {bonds.length === 0
              ? 'Active CBK bond quotes are pending the next official market sync.'
              : `No active ${filterType} bonds in the current feed.`}
          </p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            {bonds.length === 0 ? (
              <>
                Salamanda only publishes verified Central Bank of Kenya and NSE bond yields. View
                sync history on{' '}
                <Link href="/sources" className="text-primary underline">
                  Sources &amp; freshness
                </Link>
                .
              </>
            ) : (
              'Try switching to All Active Bonds to view every listed sovereign issue.'
            )}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-secondary/40 font-mono uppercase text-[10px] text-muted-foreground border-b border-border">
              <tr>
                <th className="px-5 py-3">Security Code</th>
                <th className="px-4 py-3">Tax Status</th>
                <th className="px-4 py-3">Coupon</th>
                <th className="px-4 py-3">Maturity / Left</th>
                <th className="px-4 py-3">Clean / Dirty</th>
                <th className="px-4 py-3">Gross YTM</th>
                <th className="px-4 py-3 text-emerald-500 font-semibold">Tax-Equiv. Yield</th>
                <th className="px-4 py-3">Est. Net Annual</th>
                <th className="px-4 py-3">As Of</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredBonds.map((bond) => {
                const netAnnualCash = calculateAnnualReturn(bond, investmentKES);
                return (
                  <tr
                    key={bond.issueNumber}
                    className="hover:bg-secondary/20 transition-colors cursor-pointer"
                    onClick={() => setSelectedBond(bond)}
                  >
                    <td className="px-5 py-3 font-semibold font-mono text-foreground">
                      <div>{bond.issueNumber}</div>
                      {bond.sourceUrl && (
                        <a
                          href={bond.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[10px] font-normal text-muted-foreground hover:text-primary"
                        >
                          Source <ExternalLink size={10} />
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {bond.isTaxExempt ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[10px] px-2 py-0.5 font-bold">
                          <ShieldCheck size={12} />
                          0% TAX-FREE
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded bg-secondary text-muted-foreground font-mono text-[10px] px-2 py-0.5">
                          {bond.withholdingTaxPercent}% WHT
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono">{bond.couponRate.toFixed(2)}%</td>
                    <td className="px-4 py-3">
                      <p className="font-mono">{formatShortDate(bond.maturityDate)}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {bond.remainingTenorYears} yrs left
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <span className="text-foreground">
                        {bond.cleanPrice !== null ? bond.cleanPrice.toFixed(2) : '—'}
                      </span>{' '}
                      /{' '}
                      <span className="text-muted-foreground">
                        {bond.dirtyPrice !== null ? bond.dirtyPrice.toFixed(2) : '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-medium">
                      {bond.yieldToMaturity !== null ? `${bond.yieldToMaturity.toFixed(2)}%` : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                      {bond.taxEquivalentYield !== null
                        ? `${bond.taxEquivalentYield.toFixed(2)}%`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-foreground">
                      {formatExactKES(netAnnualCash)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-muted-foreground">
                      {formatShortDate(bond.lastTradedDate || bond.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedBond(bond);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                      >
                        Client Pitch
                        <ArrowUpRight size={12} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Selected Pitch Drawer */}
      {selectedBond && (
        <div className="p-6 bg-secondary/30 border-t border-border flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase text-primary font-bold">
              Client Allocation Proposal Selected
            </span>
            <h3 className="font-semibold text-base text-foreground">
              {selectedBond.issueNumber} ·{' '}
              {selectedBond.taxEquivalentYield !== null
                ? `${selectedBond.taxEquivalentYield.toFixed(2)}% Tax-Equivalent Yield`
                : `${selectedBond.couponRate.toFixed(2)}% Coupon`}
            </h3>
            <p className="text-xs text-muted-foreground">
              On an allocation of {formatExactKES(investmentKES)}, this bond generates{' '}
              <strong className="text-foreground">
                {formatExactKES(calculateAnnualReturn(selectedBond, investmentKES))}
              </strong>{' '}
              net interest annually (
              {selectedBond.isTaxExempt
                ? '100% Tax-Exempt'
                : `Net of ${selectedBond.withholdingTaxPercent}% WHT`}
              ).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => openPrintablePitch(selectedBond)}
              className="px-4 py-2 bg-primary text-primary-foreground rounded text-xs font-semibold flex items-center gap-1.5 hover:bg-primary/90 transition-colors shadow-sm"
            >
              <Printer size={14} />
              Print / Save 1-Page PDF Pitch
            </button>
            <button
              onClick={() => setSelectedBond(null)}
              className="px-3 py-2 border border-border bg-background rounded text-xs text-muted-foreground hover:bg-muted"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
