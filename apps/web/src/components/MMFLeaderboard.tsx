'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { TrendingUp, ExternalLink, AlertCircle } from 'lucide-react';
import type { MMFRateDTO } from '@salamanda/database';
import { formatExactKES, formatShortDate } from '../lib/formatters';

interface MMFLeaderboardProps {
  rates: MMFRateDTO[];
}

export function MMFLeaderboard({ rates }: MMFLeaderboardProps) {
  const [testAmount, setTestAmount] = useState<number>(1_000_000);

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
      {/* Header */}
      <div className="p-6 border-b border-border flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="text-primary size-5" />
            <h2 className="font-semibold text-lg text-foreground">
              Kenyan Money Market Funds Leaderboard
            </h2>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Published effective annual yields across CMA-licensed Collective Investment Schemes, net of 15% WHT.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Test Amount:</span>
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-muted-foreground">
              KES
            </span>
            <input
              type="number"
              min={1000}
              value={testAmount}
              onChange={(e) => setTestAmount(Math.max(0, Number(e.target.value)))}
              className="h-8 pl-10 pr-3 rounded border border-border bg-background text-xs font-mono w-32 outline-none focus:ring-1 focus:ring-primary"
              step="100000"
            />
          </div>
        </div>
      </div>

      {/* Table or Honest Empty State */}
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
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-secondary/40 font-mono uppercase text-[10px] text-muted-foreground border-b border-border">
              <tr>
                <th className="px-5 py-3 w-12">Rank</th>
                <th className="px-4 py-3">Fund / Manager</th>
                <th className="px-4 py-3">Effective Annual Rate</th>
                <th className="px-4 py-3 text-emerald-500 font-semibold">
                  Net Yield (After WHT)
                </th>
                <th className="px-4 py-3">Est. Net Annual Return</th>
                <th className="px-4 py-3">Min. Deposit</th>
                <th className="px-4 py-3 text-right">Rate Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rates.map((fund, index) => {
                const netReturn = Math.round((testAmount * fund.netEffectiveRate) / 100);
                return (
                  <tr key={fund.fundSlug} className="hover:bg-secondary/20 transition-colors">
                    <td className="px-5 py-3 font-mono font-bold text-muted-foreground">
                      #{index + 1}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-foreground">{fund.fundName}</p>
                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                        <span>{fund.managerName}</span>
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
                    <td className="px-4 py-3 font-mono font-semibold text-sm text-foreground">
                      {fund.effectiveAnnualRate.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">
                      {fund.netEffectiveRate.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-foreground">
                      +{formatExactKES(netReturn)}
                    </td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {fund.minInvestmentKES !== null
                        ? formatExactKES(fund.minInvestmentKES)
                        : 'Not supplied'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[10px] text-muted-foreground">
                      {formatShortDate(fund.rateDate)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
