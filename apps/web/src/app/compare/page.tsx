import React from 'react';
import {
  getActiveBonds,
  getLatestMMFRates,
  getLatestTBillAuctions,
} from '@salamanda/database';
import { NetYieldComparator } from '../../components/NetYieldComparator';

export const dynamic = 'force-dynamic';

export default async function ComparePage() {
  const [bonds, mmfs, tbills] = await Promise.all([
    getActiveBonds(),
    getLatestMMFRates(),
    getLatestTBillAuctions(6),
  ]);

  const topIFB =
    bonds
      .filter((b) => b.bondType === 'IFB')
      .sort((a, b) => (b.taxEquivalentYield ?? b.couponRate) - (a.taxEquivalentYield ?? a.couponRate))[0] ??
    null;
  const topFXD =
    bonds
      .filter((b) => b.bondType === 'FXD')
      .sort((a, b) => (b.taxEquivalentYield ?? b.couponRate) - (a.taxEquivalentYield ?? a.couponRate))[0] ??
    null;
  const topMMF = mmfs[0] ?? null;
  const tbill364 = tbills.find((t) => t.tenorDays === 364) ?? null;

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <div className="text-xs font-mono uppercase text-primary font-semibold">
          ALLOCATION DECISION ENGINE
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground mt-1">
          Kenyan Net-Yield Comparator (IFB vs. FXD vs. T-Bill vs. MMF)
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Compare exact after-tax KES returns across Kenya&apos;s primary fixed-income instruments using statutory WHT rules.
        </p>
      </div>

      <NetYieldComparator
        topIFB={topIFB}
        topFXD={topFXD}
        topMMF={topMMF}
        tbill364={tbill364}
      />
    </div>
  );
}
