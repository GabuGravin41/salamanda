import React from 'react';
import Link from 'next/link';
import { Percent, ExternalLink, AlertCircle } from 'lucide-react';
import { getLatestTBillAuctions } from '@salamanda/database';
import { formatKES, formatShortDate } from '../../lib/formatters';

export const revalidate = 300;

export default async function TBillsPage() {
  const auctions = await getLatestTBillAuctions(24);

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <div className="text-xs font-mono uppercase text-primary font-semibold">
          SHORT-TERM SOVEREIGN PAPER
        </div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground mt-1">
          CBK Treasury Bill Auctions (91 · 182 · 364 Day)
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Weekly Central Bank of Kenya weighted average auction rates normalized for 15% Withholding Tax.
        </p>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-border flex items-center gap-2">
          <Percent className="size-5 text-primary shrink-0" />
          <h2 className="font-semibold text-base text-foreground">Recent Weekly Auction Results</h2>
        </div>

        {auctions.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <AlertCircle className="size-6 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium text-foreground">
              Weekly CBK Treasury Bill results are pending the next auction sync.
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              91-, 182-, and 364-day weighted average auction rates update after each Central Bank
              of Kenya weekly tender. View feed status on{' '}
              <Link href="/sources" className="text-primary underline">
                Sources &amp; freshness
              </Link>
              .
            </p>
          </div>
        ) : (
          <>
            {/* Native Mobile Card View (< 768px) */}
            <div className="md:hidden divide-y divide-border">
              {auctions.map((a) => (
                <article key={a.id} className="p-4 space-y-3">
                  {/* Top Row: Issue + Tenor Badge + CBK Source */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-sm text-foreground">
                        {a.issueNumber}
                      </span>
                      <span className="inline-flex items-center rounded bg-secondary border border-border px-2 py-0.5 font-mono text-[10px] font-semibold text-secondary-foreground">
                        {a.tenorDays} Days
                      </span>
                    </div>

                    {a.sourceUrl && (
                      <a
                        href={a.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[10px] font-medium text-primary hover:bg-muted shrink-0"
                      >
                        CBK <ExternalLink size={10} />
                      </a>
                    )}
                  </div>

                  {/* Rates Grid */}
                  <div className="grid grid-cols-2 gap-2 rounded-md border border-border bg-muted/30 p-2.5">
                    <div className="min-w-0">
                      <div className="text-[9.5px] font-mono uppercase text-muted-foreground">
                        Net Rate (15% WHT)
                      </div>
                      <div className="mt-1 font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {a.netRate.toFixed(2)}%
                      </div>
                    </div>
                    <div className="min-w-0 text-right">
                      <div className="text-[9.5px] font-mono uppercase text-muted-foreground">
                        Gross Rate
                      </div>
                      <div className="mt-1 font-mono font-semibold text-sm text-foreground tabular-nums">
                        {a.weightedAverageRate.toFixed(3)}%
                      </div>
                    </div>
                  </div>

                  {/* Dates & Volume Metadata */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                    <div>
                      <span className="text-[9.5px] uppercase text-muted-foreground block">
                        Auction Date
                      </span>
                      <span className="text-foreground">{formatShortDate(a.auctionDate)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[9.5px] uppercase text-muted-foreground block">
                        Maturity
                      </span>
                      <span className="text-muted-foreground">{formatShortDate(a.maturityDate)}</span>
                    </div>
                  </div>

                  {(a.amountOfferedKES !== null || a.amountAcceptedKES !== null) && (
                    <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2 text-[10.5px] font-mono text-muted-foreground">
                      <span>Offered / Accepted</span>
                      <span className="text-foreground/90 tabular-nums">
                        {formatKES(a.amountOfferedKES)} / {formatKES(a.amountAcceptedKES)}
                      </span>
                    </div>
                  )}
                </article>
              ))}
            </div>

            {/* Desktop Table (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-secondary/40 font-mono uppercase text-[10px] text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-5 py-3">Issue</th>
                    <th className="px-4 py-3">Tenor</th>
                    <th className="px-4 py-3">Auction Date</th>
                    <th className="px-4 py-3">Maturity</th>
                    <th className="px-4 py-3">Gross Rate</th>
                    <th className="px-4 py-3 text-emerald-500 font-semibold">Net (15% WHT)</th>
                    <th className="px-4 py-3">Offered / Accepted</th>
                    <th className="px-4 py-3 text-right">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {auctions.map((a) => (
                    <tr key={a.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="px-5 py-3 font-mono font-semibold text-foreground">
                        {a.issueNumber}
                      </td>
                      <td className="px-4 py-3 font-mono">{a.tenorDays} Days</td>
                      <td className="px-4 py-3 font-mono">{formatShortDate(a.auctionDate)}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {formatShortDate(a.maturityDate)}
                      </td>
                      <td className="px-4 py-3 font-mono font-medium">
                        {a.weightedAverageRate.toFixed(3)}%
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {a.netRate.toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {formatKES(a.amountOfferedKES)} / {formatKES(a.amountAcceptedKES)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {a.sourceUrl ? (
                          <a
                            href={a.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            CBK <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
