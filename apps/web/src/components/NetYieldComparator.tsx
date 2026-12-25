'use client';

import React, { useState, useMemo } from 'react';
import { Scale, ShieldCheck, Info } from 'lucide-react';
import type { BondDTO, MMFRateDTO, TBillAuctionDTO } from '@salamanda/database';
import { formatExactKES } from '../lib/formatters';

interface NetYieldComparatorProps {
  topIFB: BondDTO | null;
  topFXD: BondDTO | null;
  topMMF: MMFRateDTO | null;
  tbill364: TBillAuctionDTO | null;
}

export function NetYieldComparator({
  topIFB,
  topFXD,
  topMMF,
  tbill364,
}: NetYieldComparatorProps) {
  const [principalKES, setPrincipalKES] = useState<number>(1_000_000);
  const [residency, setResidency] = useState<'RESIDENT' | 'NON_RESIDENT'>('RESIDENT');

  // Interactive what-if inputs pre-filled from live DB when present, otherwise editable user scenarios
  const [ifbGross, setIfbGross] = useState<number>(topIFB?.yieldToMaturity ?? topIFB?.couponRate ?? 15.0);
  const [fxdGross, setFxdGross] = useState<number>(topFXD?.yieldToMaturity ?? topFXD?.couponRate ?? 15.5);
  const [fxdLongTenor, setFxdLongTenor] = useState<boolean>(
    topFXD ? topFXD.tenorYears >= 10 : true
  );
  const [tbillGross, setTbillGross] = useState<number>(tbill364?.weightedAverageRate ?? 11.5);
  const [mmfGross, setMmfGross] = useState<number>(topMMF?.effectiveAnnualRate ?? 13.0);

  const scenarios = useMemo(() => {
    const fxdWht = fxdLongTenor ? 10 : 15;
    const rows = [
      {
        id: 'ifb',
        label: topIFB ? `Tax-Free IFB (${topIFB.issueNumber})` : 'Tax-Free Infrastructure Bond (Scenario)',
        gross: ifbGross,
        wht: 0,
        liquidity: 'Secondary NSE / DhowCSD',
        sourceBacked: Boolean(topIFB),
      },
      {
        id: 'fxd',
        label: topFXD
          ? `Fixed Coupon Bond (${topFXD.issueNumber})`
          : `Fixed Coupon FXD (${fxdLongTenor ? '≥10yr' : '<10yr'} Scenario)`,
        gross: fxdGross,
        wht: fxdWht,
        liquidity: 'Secondary NSE / DhowCSD',
        sourceBacked: Boolean(topFXD),
      },
      {
        id: 'tbill',
        label: tbill364 ? `364-Day T-Bill (${tbill364.issueNumber})` : '364-Day Treasury Bill (Scenario)',
        gross: tbillGross,
        wht: 15,
        liquidity: 'Matures in 364 days',
        sourceBacked: Boolean(tbill364),
      },
      {
        id: 'mmf',
        label: topMMF ? `Money Market Fund (${topMMF.fundName})` : 'CMA Money Market Fund (Scenario)',
        gross: mmfGross,
        wht: 15,
        liquidity: 'T+1 to T+3 withdrawal',
        sourceBacked: Boolean(topMMF),
      },
    ];

    return rows
      .map((row) => {
        const netRate = Number((row.gross * (1 - row.wht / 100)).toFixed(2));
        const tey = Number((netRate / 0.85).toFixed(2));
        const grossAnnualKES = Math.round((principalKES * row.gross) / 100);
        const taxKES = Math.round((grossAnnualKES * row.wht) / 100);
        const netAnnualKES = grossAnnualKES - taxKES;
        return { ...row, netRate, tey, grossAnnualKES, taxKES, netAnnualKES };
      })
      .sort((a, b) => b.netAnnualKES - a.netAnnualKES);
  }, [principalKES, ifbGross, fxdGross, fxdLongTenor, tbillGross, mmfGross, topIFB, topFXD, tbill364, topMMF]);

  const best = scenarios[0];
  const worst = scenarios[scenarios.length - 1];
  const annualSpreadKES = best && worst ? best.netAnnualKES - worst.netAnnualKES : 0;

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="bg-card border border-border rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Scale className="size-5 text-emerald-500" />
            <div>
              <h2 className="font-semibold text-base text-foreground">
                Allocation & Scenario Inputs
              </h2>
              <p className="text-xs text-muted-foreground">
                Pre-filled with latest ingested Postgres benchmarks where available; adjust any rate to model a quote.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setResidency('RESIDENT')}
              className={`px-3 py-1.5 rounded text-xs font-medium ${
                residency === 'RESIDENT'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground'
              }`}
            >
              Kenyan / EAC Resident
            </button>
            <button
              type="button"
              onClick={() => setResidency('NON_RESIDENT')}
              className={`px-3 py-1.5 rounded text-xs font-medium ${
                residency === 'NON_RESIDENT'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground'
              }`}
            >
              Non-Resident / Diaspora
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground block">Principal (KES)</span>
            <input
              type="number"
              min={50000}
              step={100000}
              value={principalKES}
              onChange={(e) => setPrincipalKES(Math.max(0, Number(e.target.value)))}
              className="w-full h-9 px-3 rounded border border-border bg-background font-mono text-xs"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground block">IFB Gross YTM (%)</span>
            <input
              type="number"
              step={0.1}
              value={ifbGross}
              onChange={(e) => setIfbGross(Number(e.target.value))}
              className="w-full h-9 px-3 rounded border border-border bg-background font-mono text-xs"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground block">
              FXD Gross YTM (%) ·{' '}
              <button
                type="button"
                onClick={() => setFxdLongTenor((v) => !v)}
                className="text-primary underline"
              >
                {fxdLongTenor ? '≥10yr (10%)' : '<10yr (15%)'}
              </button>
            </span>
            <input
              type="number"
              step={0.1}
              value={fxdGross}
              onChange={(e) => setFxdGross(Number(e.target.value))}
              className="w-full h-9 px-3 rounded border border-border bg-background font-mono text-xs"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground block">364-Day T-Bill (%)</span>
            <input
              type="number"
              step={0.1}
              value={tbillGross}
              onChange={(e) => setTbillGross(Number(e.target.value))}
              className="w-full h-9 px-3 rounded border border-border bg-background font-mono text-xs"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground block">MMF Gross EAR (%)</span>
            <input
              type="number"
              step={0.1}
              value={mmfGross}
              onChange={(e) => setMmfGross(Number(e.target.value))}
              className="w-full h-9 px-3 rounded border border-border bg-background font-mono text-xs"
            />
          </label>
        </div>

        <div className="flex items-start gap-2 rounded border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
          <Info size={14} className="mt-0.5 shrink-0 text-primary" />
          <p>
            {residency === 'RESIDENT'
              ? 'Kenyan/EAC statutory fixed-income WHT: 0% IFB, 10% FXD (≥10yr original tenor), 15% FXD (<10yr), 15% T-Bills & MMFs. NSE dividends are taxed at 5% WHT.'
              : 'Non-resident fixed-income WHT follows the same 0% IFB / 10% ≥10yr FXD / 15% short paper rules; NSE equity dividends are taxed at 15% WHT unless reduced by a Double Taxation Agreement (DTA).'}
          </p>
        </div>
      </div>

      {/* Comparison Table */}
      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="p-5 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-base text-foreground">
              After-Tax Annual Cashflow Comparison ({formatExactKES(principalKES)})
            </h3>
            <p className="text-xs text-muted-foreground">
              Ranked by net cash in pocket per year. Top option beats lowest option by{' '}
              <strong className="text-emerald-600 dark:text-emerald-400 font-mono">
                {formatExactKES(annualSpreadKES)} / year
              </strong>
              .
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-secondary/40 font-mono uppercase text-[10px] text-muted-foreground border-b border-border">
              <tr>
                <th className="px-5 py-3">Instrument</th>
                <th className="px-4 py-3">Gross Rate</th>
                <th className="px-4 py-3">WHT</th>
                <th className="px-4 py-3 text-emerald-500 font-semibold">Net Effective Yield</th>
                <th className="px-4 py-3">15%-Basis TEY</th>
                <th className="px-4 py-3">Annual Tax Paid</th>
                <th className="px-4 py-3">Net Annual Cash</th>
                <th className="px-4 py-3">Liquidity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {scenarios.map((row, idx) => (
                <tr key={row.id} className="hover:bg-secondary/20 transition-colors">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-muted-foreground">#{idx + 1}</span>
                      <span className="font-semibold text-foreground">{row.label}</span>
                    </div>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {row.sourceBacked ? 'Live Postgres benchmark' : 'User-editable scenario'}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono">{row.gross.toFixed(2)}%</td>
                  <td className="px-4 py-3 font-mono">
                    {row.wht === 0 ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <ShieldCheck size={12} /> 0%
                      </span>
                    ) : (
                      `${row.wht}%`
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                    {row.netRate.toFixed(2)}%
                  </td>
                  <td className="px-4 py-3 font-mono">{row.tey.toFixed(2)}%</td>
                  <td className="px-4 py-3 font-mono text-muted-foreground">
                    {formatExactKES(row.taxKES)}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-foreground">
                    {formatExactKES(row.netAnnualKES)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{row.liquidity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
