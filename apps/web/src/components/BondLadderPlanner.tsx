'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarRange,
  Plus,
  Trash2,
  Sparkles,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type { BondDTO } from '@salamanda/database';
import { formatExactKES } from '../lib/formatters';
import { escapeHtml } from '../lib/escape-html';

interface BondLadderPlannerProps {
  bonds: BondDTO[];
}

interface LadderLeg {
  id: string;
  issueNumber: string;
  principalKES: number;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getCouponMonths(maturityIso: string): [number, number] {
  const d = new Date(maturityIso);
  if (Number.isNaN(d.getTime())) return [0, 6];
  const m1 = d.getUTCMonth();
  const m2 = (m1 + 6) % 12;
  return m1 < m2 ? [m1, m2] : [m2, m1];
}

function buildAutoMonthlyLadder(bonds: BondDTO[], totalPerLeg = 1_000_000): LadderLeg[] {
  // Prefer highest tax-equivalent yield bonds covering distinct month pairs (0&6, 1&7, ..., 5&11)
  const chosen: LadderLeg[] = [];
  const usedPairs = new Set<number>();

  // Prioritize IFBs first, then highest TEY FXDs
  const sorted = [...bonds].sort((a, b) => {
    if (a.isTaxExempt !== b.isTaxExempt) return a.isTaxExempt ? -1 : 1;
    return (b.taxEquivalentYield ?? 0) - (a.taxEquivalentYield ?? 0);
  });

  for (const bond of sorted) {
    const [m1] = getCouponMonths(bond.maturityDate);
    const pairKey = m1 % 6;
    if (usedPairs.has(pairKey)) continue;
    usedPairs.add(pairKey);
    chosen.push({
      id: `${bond.issueNumber}-${pairKey}`,
      issueNumber: bond.issueNumber,
      principalKES: totalPerLeg,
    });
    if (chosen.length === 6) break;
  }

  return chosen;
}

export function BondLadderPlanner({ bonds }: BondLadderPlannerProps) {
  const bondMap = useMemo(() => new Map(bonds.map((b) => [b.issueNumber, b])), [bonds]);

  const [legs, setLegs] = useState<LadderLeg[]>(() => buildAutoMonthlyLadder(bonds, 1_000_000).slice(0, 3));
  const [selectedToAdd, setSelectedToAdd] = useState<string>(bonds[0]?.issueNumber || '');

  const addLeg = () => {
    if (!selectedToAdd || !bondMap.has(selectedToAdd)) return;
    setLegs((prev) => [
      ...prev,
      { id: `${selectedToAdd}-${Date.now()}`, issueNumber: selectedToAdd, principalKES: 1_000_000 },
    ]);
  };

  const removeLeg = (id: string) => {
    setLegs((prev) => prev.filter((l) => l.id !== id));
  };

  const updatePrincipal = (id: string, value: number) => {
    setLegs((prev) =>
      prev.map((l) => (l.id === id ? { ...l, principalKES: Math.max(0, value) } : l))
    );
  };

  const ladderStats = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, idx) => ({
      monthIndex: idx,
      monthLabel: MONTH_LABELS[idx],
      grossKES: 0,
      whtKES: 0,
      netKES: 0,
      payers: [] as string[],
    }));

    let totalPrincipal = 0;
    let totalGrossAnnual = 0;
    let totalWhtAnnual = 0;
    let totalNetAnnual = 0;

    for (const leg of legs) {
      const bond = bondMap.get(leg.issueNumber);
      if (!bond || leg.principalKES <= 0) continue;

      totalPrincipal += leg.principalKES;
      const semiAnnualGross = Math.round(((leg.principalKES * bond.couponRate) / 100) / 2);
      const semiAnnualWht = Math.round((semiAnnualGross * bond.withholdingTaxPercent) / 100);
      const semiAnnualNet = semiAnnualGross - semiAnnualWht;

      totalGrossAnnual += semiAnnualGross * 2;
      totalWhtAnnual += semiAnnualWht * 2;
      totalNetAnnual += semiAnnualNet * 2;

      const [m1, m2] = getCouponMonths(bond.maturityDate);
      for (const m of [m1, m2]) {
        months[m].grossKES += semiAnnualGross;
        months[m].whtKES += semiAnnualWht;
        months[m].netKES += semiAnnualNet;
        months[m].payers.push(bond.issueNumber);
      }
    }

    const maxMonthlyNet = Math.max(1, ...months.map((m) => m.netKES));
    const monthsCovered = months.filter((m) => m.netKES > 0).length;
    const weightedNetYield =
      totalPrincipal > 0 ? Number(((totalNetAnnual / totalPrincipal) * 100).toFixed(2)) : 0;

    return {
      months,
      totalPrincipal,
      totalGrossAnnual,
      totalWhtAnnual,
      totalNetAnnual,
      avgMonthlyNet: Math.round(totalNetAnnual / 12),
      maxMonthlyNet,
      monthsCovered,
      weightedNetYield,
    };
  }, [legs, bondMap]);

  const openPrintableLadder = () => {
    const rowsHtml = ladderStats.months
      .map(
        (m) => `<tr>
          <td><strong>${escapeHtml(m.monthLabel)}</strong></td>
          <td>${m.payers.length ? escapeHtml(m.payers.join(', ')) : '—'}</td>
          <td>${escapeHtml(formatExactKES(m.grossKES))}</td>
          <td>${escapeHtml(formatExactKES(m.whtKES))}</td>
          <td><strong>${escapeHtml(formatExactKES(m.netKES))}</strong></td>
        </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><title>Salamanda Bond Ladder Schedule</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; max-width: 820px; margin: 28px auto; padding: 0 20px; }
  h1 { margin: 4px 0; font-size: 22px; }
  .eyebrow { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #047857; font-weight: 700; }
  .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 20px 0; }
  .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
  .card span { font-size: 10px; text-transform: uppercase; color: #64748b; display: block; }
  .card strong { font-size: 17px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 16px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
  th { background: #f8fafc; font-size: 10px; text-transform: uppercase; color: #475569; }
</style></head>
<body>
  <div class="eyebrow">Salamanda Capital Markets · Kenyan Bond Ladder Schedule</div>
  <h1>12-Month Net Coupon Cashflow Plan</h1>
  <div class="summary">
    <div class="card"><span>Total Principal</span><strong>${escapeHtml(formatExactKES(ladderStats.totalPrincipal))}</strong></div>
    <div class="card"><span>Net Annual Income</span><strong>${escapeHtml(formatExactKES(ladderStats.totalNetAnnual))}</strong></div>
    <div class="card"><span>Avg Monthly Net</span><strong>${escapeHtml(formatExactKES(ladderStats.avgMonthlyNet))}</strong></div>
    <div class="card"><span>Months Covered</span><strong>${escapeHtml(ladderStats.monthsCovered)} / 12</strong></div>
  </div>
  <table>
    <thead><tr><th>Month</th><th>Paying Securities</th><th>Gross Coupon</th><th>WHT</th><th>Net Cashflow</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <script>window.onload = () => window.print();</script>
</body></html>`;

    const win = window.open('', '_blank', 'width=880,height=900');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-lg p-5">
          <p className="text-xs text-muted-foreground">Total Ladder Principal</p>
          <p className="text-2xl font-mono font-bold text-foreground mt-1">
            {formatExactKES(ladderStats.totalPrincipal)}
          </p>
          <p className="text-[10px] font-mono text-muted-foreground mt-1">
            {legs.length} bond legs selected
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-5">
          <p className="text-xs text-muted-foreground">Net Annual Cashflow</p>
          <p className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {formatExactKES(ladderStats.totalNetAnnual)}
          </p>
          <p className="text-[10px] font-mono text-muted-foreground mt-1">
            Weighted Net Yield: {ladderStats.weightedNetYield.toFixed(2)}%
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-5">
          <p className="text-xs text-muted-foreground">Average Monthly Income</p>
          <p className="text-2xl font-mono font-bold text-foreground mt-1">
            {formatExactKES(ladderStats.avgMonthlyNet)}
          </p>
          <p className="text-[10px] font-mono text-muted-foreground mt-1">
            Annual WHT Paid: {formatExactKES(ladderStats.totalWhtAnnual)}
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-5">
          <p className="text-xs text-muted-foreground">Cashflow Coverage</p>
          <p className="text-2xl font-mono font-bold text-foreground mt-1">
            {ladderStats.monthsCovered} / 12 mos
          </p>
          <p className="text-[10px] font-mono text-muted-foreground mt-1">
            Semi-annual CBK coupon schedule
          </p>
        </div>
      </div>

      {/* Ladder Builder Controls */}
      <div className="bg-card border border-border rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarRange className="size-5 text-emerald-500" />
            <div>
              <h2 className="font-semibold text-base text-foreground">
                Configure Your CBK Bond Ladder
              </h2>
              <p className="text-xs text-muted-foreground">
                Combine active CBK IFBs and FXDs with staggered maturity months to receive coupons every month of the year.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bonds.length === 0}
              onClick={() => setLegs(buildAutoMonthlyLadder(bonds, 1_000_000))}
              className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Sparkles size={13} />
              Auto-Build 12-Month Ladder
            </button>
            <button
              type="button"
              disabled={legs.length === 0}
              onClick={openPrintableLadder}
              className="inline-flex items-center gap-1.5 rounded border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Printer size={13} />
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Add Leg Bar */}
        {bonds.length === 0 ? (
          <div className="rounded border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
            Active CBK bond issues are pending the next official market sync. Once sovereign bonds
            populate, you can stack staggered maturity legs here to plan monthly coupon cashflow.
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
            <select
              value={selectedToAdd}
              onChange={(e) => setSelectedToAdd(e.target.value)}
              aria-label="Select bond to add to ladder"
              className="h-9 flex-1 min-w-0 w-full sm:w-auto sm:min-w-[240px] rounded border border-border bg-background text-foreground px-3 text-xs font-mono"
            >
              {bonds.map((b) => {
                const [m1, m2] = getCouponMonths(b.maturityDate);
                return (
                  <option key={b.issueNumber} value={b.issueNumber}>
                    {b.issueNumber} · {b.couponRate.toFixed(2)}% ({b.withholdingTaxPercent}% WHT) · Pays{' '}
                    {MONTH_LABELS[m1]}/{MONTH_LABELS[m2]}
                  </option>
                );
              })}
            </select>
            <button
              type="button"
              onClick={addLeg}
              className="inline-flex items-center gap-1.5 h-9 rounded bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 cursor-pointer"
            >
              <Plus size={14} />
              Add Bond
            </button>
          </div>
        )}

        {/* Selected Legs List */}
        {legs.length > 0 && (
          <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
            {legs.map((leg) => {
              const bond = bondMap.get(leg.issueNumber);
              if (!bond) return null;
              const [m1, m2] = getCouponMonths(bond.maturityDate);
              return (
                <div
                  key={leg.id}
                  className="p-3 bg-background/50 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-foreground">{bond.issueNumber}</span>
                      {bond.isTaxExempt ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[10px] px-1.5 py-0.5 font-semibold">
                          <ShieldCheck size={10} /> 0% WHT
                        </span>
                      ) : (
                        <span className="rounded bg-secondary text-muted-foreground font-mono text-[10px] px-1.5 py-0.5">
                          {bond.withholdingTaxPercent}% WHT
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
                      Coupon {bond.couponRate.toFixed(2)}% · Pays in {MONTH_LABELS[m1]} &amp;{' '}
                      {MONTH_LABELS[m2]}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">KES</span>
                    <input
                      type="number"
                      min={50000}
                      step={100000}
                      value={leg.principalKES}
                      onChange={(e) => updatePrincipal(leg.id, Number(e.target.value))}
                      className="h-8 w-32 rounded border border-border bg-background text-foreground px-2 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeLeg(leg.id)}
                      aria-label={`Remove ${bond.issueNumber}`}
                      className="p-1.5 rounded text-muted-foreground hover:text-red-600 dark:hover:text-red-400 hover:bg-muted cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 12-Month Visual Cashflow Calendar */}
      <div className="bg-card border border-border rounded-lg p-6 space-y-4">
        <h3 className="font-semibold text-base text-foreground">
          12-Month Net Coupon Cashflow Distribution (Jan – Dec)
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {ladderStats.months.map((m) => {
            const pct = Math.round((m.netKES / ladderStats.maxMonthlyNet) * 100);
            return (
              <div
                key={m.monthLabel}
                className="border border-border rounded-lg p-3 bg-background/60 flex flex-col justify-between space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-xs text-foreground">{m.monthLabel}</span>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {m.payers.length} {m.payers.length === 1 ? 'bond' : 'bonds'}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${m.netKES > 0 ? Math.max(8, pct) : 0}%` }}
                  />
                </div>
                <div>
                  <p className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">
                    {formatExactKES(m.netKES)}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate" title={m.payers.join(', ')}>
                    {m.payers.length ? m.payers.join(', ') : 'No coupon'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
