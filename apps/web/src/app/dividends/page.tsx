import React from 'react';
import Link from 'next/link';
import { CalendarDays, ExternalLink, AlertCircle } from 'lucide-react';
import { getUpcomingDividends } from '@salamanda/database';
import { formatShortDate } from '../../lib/formatters';

export const dynamic = 'force-dynamic';

export default async function DividendsPage() {
  const actions = await getUpcomingDividends(45);

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <div className="text-xs font-mono uppercase text-primary font-semibold">
          NAIROBI SECURITIES EXCHANGE
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground mt-1">
          NSE Dividend & Book-Closure Calendar
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Upcoming and recent NSE corporate actions showing cum-dividend cutoffs and net payouts for Kenyan/EAC residents (5% WHT) vs. non-residents (15% WHT).
        </p>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="p-5 border-b border-border flex items-center gap-2">
          <CalendarDays className="size-5 text-primary" />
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
          <div className="overflow-x-auto">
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
        )}
      </div>
    </div>
  );
}
