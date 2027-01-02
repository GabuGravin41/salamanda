import React from 'react';
import Link from 'next/link';
import { CalendarDays, ExternalLink, AlertCircle } from 'lucide-react';
import { getUpcomingDividends } from '@salamanda/database';
import { formatShortDate } from '../../lib/formatters';

export const revalidate = 300;

export default async function DividendsPage() {
  const actions = await getUpcomingDividends(45);

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <div className="text-xs font-mono uppercase text-primary font-semibold">
          NAIROBI SECURITIES EXCHANGE
        </div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground mt-1">
          NSE Dividend &amp; Book-Closure Calendar
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Upcoming and recent NSE corporate actions showing cum-dividend cutoffs and net payouts for Kenyan/EAC residents (5% WHT) vs. non-residents (15% WHT).
        </p>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-border flex items-center gap-2">
          <CalendarDays className="size-5 text-primary shrink-0" />
          <h2 className="font-semibold text-base text-foreground">Declared Corporate Actions</h2>
        </div>

        {actions.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <AlertCircle className="size-6 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium text-foreground">
              No upcoming NSE dividend book-closure dates in the current cycle.
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Declared Nairobi Securities Exchange interim and final dividend circulars appear here
              as soon as listed issuers announce book-closure dates. View feed status on{' '}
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
              {actions.map((item) => (
                <article key={item.id} className="p-4 space-y-3">
                  {/* Top Row: Ticker, Action Badge, Company & NSE Source */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-sm text-foreground">
                          {item.ticker}
                        </span>
                        <span className="inline-flex items-center rounded bg-secondary border border-border px-2 py-0.5 font-mono text-[10px] text-secondary-foreground">
                          {item.actionType}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 break-words">
                        {item.companyName}
                      </p>
                    </div>

                    {item.sourceUrl && (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-[10px] font-medium text-primary hover:bg-muted shrink-0"
                      >
                        NSE <ExternalLink size={10} />
                      </a>
                    )}
                  </div>

                  {/* Payouts 3-Column Mini-Grid */}
                  <div className="grid grid-cols-3 gap-2 rounded-md border border-border bg-muted/30 p-2.5">
                    <div className="min-w-0">
                      <div className="text-[9.5px] font-mono uppercase text-muted-foreground leading-tight">
                        Resident Net
                      </div>
                      <div className="mt-1 font-mono font-bold text-xs sm:text-sm text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {item.currency} {item.netPayoutPerShare.toFixed(2)}
                      </div>
                      <div className="text-[9.5px] font-mono text-muted-foreground">5% WHT</div>
                    </div>

                    <div className="min-w-0">
                      <div className="text-[9.5px] font-mono uppercase text-muted-foreground leading-tight">
                        Gross / Sh
                      </div>
                      <div className="mt-1 font-mono font-semibold text-xs sm:text-sm text-foreground tabular-nums">
                        {item.currency} {item.amountPerShare.toFixed(2)}
                      </div>
                    </div>

                    <div className="min-w-0 text-right">
                      <div className="text-[9.5px] font-mono uppercase text-muted-foreground leading-tight">
                        Non-Res Net
                      </div>
                      <div className="mt-1 font-mono font-medium text-xs text-muted-foreground tabular-nums">
                        {item.currency} {item.nonResidentNetPayoutPerShare.toFixed(2)}
                      </div>
                      <div className="text-[9.5px] font-mono text-muted-foreground">15% WHT</div>
                    </div>
                  </div>

                  {/* Dates Footer */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                    <div>
                      <span className="text-[9.5px] uppercase text-muted-foreground block">
                        Book Closure
                      </span>
                      <span className="text-foreground">{formatShortDate(item.bookClosureDate)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[9.5px] uppercase text-muted-foreground block">
                        Payment Date
                      </span>
                      <span className="text-muted-foreground">{formatShortDate(item.paymentDate)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop Table (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-secondary/40 font-mono uppercase text-[10px] text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-5 py-3">Ticker / Company</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Gross / Share</th>
                    <th className="px-4 py-3 text-emerald-500 font-semibold">Resident Net (5%)</th>
                    <th className="px-4 py-3">Non-Res Net (15%)</th>
                    <th className="px-4 py-3">Book Closure</th>
                    <th className="px-4 py-3">Payment Date</th>
                    <th className="px-4 py-3 text-right">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {actions.map((item) => (
                    <tr key={item.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="px-5 py-3">
                        <span className="font-mono font-bold text-foreground">{item.ticker}</span>
                        <p className="text-[10px] text-muted-foreground">{item.companyName}</p>
                      </td>
                      <td className="px-4 py-3 font-mono">{item.actionType}</td>
                      <td className="px-4 py-3 font-mono font-medium">
                        {item.currency} {item.amountPerShare.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {item.currency} {item.netPayoutPerShare.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {item.currency} {item.nonResidentNetPayoutPerShare.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-mono">{formatShortDate(item.bookClosureDate)}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {formatShortDate(item.paymentDate)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.sourceUrl ? (
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            NSE <ExternalLink size={11} />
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
