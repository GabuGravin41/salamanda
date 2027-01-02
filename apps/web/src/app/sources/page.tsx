import React from 'react';
import { ShieldCheck, Database, ExternalLink, Clock } from 'lucide-react';
import {
  getRecentIngestionRuns,
  isDbConfigured,
} from '@salamanda/database';
import { formatShortDate } from '../../lib/formatters';

export const revalidate = 300;

function statusBadgeTone(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized.includes('success') || normalized === 'ok' || normalized === 'completed') {
    return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
  }
  if (normalized.includes('fail') || normalized.includes('err')) {
    return 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30';
  }
  if (normalized.includes('warn') || normalized.includes('partial')) {
    return 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30';
  }
  return 'bg-secondary text-muted-foreground border-border';
}

export default async function SourcesPage() {
  const runs = await getRecentIngestionRuns(20);

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <div className="text-xs font-mono uppercase text-primary font-semibold">
          AUDITABILITY &amp; METHODOLOGY
        </div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground mt-1">
          Primary Sources, Freshness &amp; Kenyan Tax Methodology
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Every rate and notice published on Salamanda carries an explicit primary source URL and
          observation date.
        </p>
      </div>

      {/* Statutory Tax Methodology */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-lg p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
            <ShieldCheck size={16} className="text-emerald-500 shrink-0" />
            <span>Kenyan Withholding Tax (WHT) Rules Applied</span>
          </div>
          <ul className="space-y-2 text-xs text-muted-foreground">
            <li>
              <strong className="text-foreground">Infrastructure Bonds (IFB):</strong> 0% WHT (Tax-Exempt under Kenyan Income Tax Act).
            </li>
            <li>
              <strong className="text-foreground">Fixed Coupon Bonds (FXD ≥ 10yr original tenor):</strong> 10% WHT on coupon interest.
            </li>
            <li>
              <strong className="text-foreground">Fixed Coupon Bonds (FXD &lt; 10yr), T-Bills &amp; MMFs:</strong> 15% WHT.
            </li>
            <li>
              <strong className="text-foreground">NSE Equity Dividends:</strong> 5% WHT for Kenyan/EAC residents; 15% WHT for non-residents.
            </li>
            <li>
              <strong className="text-foreground">Tax-Equivalent Yield (TEY):</strong> Normalized to a 15% WHT taxable baseline using{' '}
              <code className="break-all">Net Yield / (1 - 0.15)</code>.
            </li>
          </ul>
        </div>

        <div className="bg-card border border-border rounded-lg p-4 sm:p-5 space-y-3 min-w-0">
          <div className="flex items-center gap-2 font-semibold text-sm text-foreground">
            <Database size={16} className="text-primary shrink-0" />
            <span>Authoritative Institutional Feeds</span>
          </div>
          <div className="space-y-2 text-xs">
            {[
              {
                name: 'Central Bank of Kenya (CBK)',
                desc: 'Weekly T-Bill auctions, Treasury Bond prospectuses, CBR & FX rates',
                url: 'https://www.centralbank.go.ke/',
              },
              {
                name: 'Nairobi Securities Exchange (NSE)',
                desc: 'Secondary bond market trades & listed equity corporate actions',
                url: 'https://www.nse.co.ke/',
              },
              {
                name: 'Capital Markets Authority (CMA)',
                desc: 'Licensed Collective Investment Schemes (MMF) oversight',
                url: 'https://www.cma.or.ke/',
              },
              {
                name: 'Kenya Law — Official Kenya Gazette',
                desc: 'Weekly statutory notices covering auctions, winding-up petitions, receiverships & estates',
                url: 'https://new.kenyalaw.org/gazettes/',
              },
            ].map((src) => (
              <a
                key={src.name}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 p-2.5 rounded border border-border hover:bg-muted transition-colors"
              >
                <div className="min-w-0">
                  <strong className="block text-foreground">{src.name}</strong>
                  <span className="text-[11px] text-muted-foreground">{src.desc}</span>
                </div>
                <ExternalLink size={13} className="text-muted-foreground shrink-0" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Ingestion Audit Log */}
      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="p-4 sm:p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="size-4 text-primary shrink-0" />
            <h2 className="font-semibold text-sm text-foreground">Recent Ingestion Runs</h2>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">
            Live feed: {isDbConfigured ? 'Connected' : 'Standby'}
          </span>
        </div>

        {runs.length === 0 ? (
          <div className="p-6 text-xs text-muted-foreground">
            No automated sync runs have been logged yet. Scheduled daily CBK, CMA, NSE, and weekly
            Kenya Gazette updates will appear here with timestamps and record counts.
          </div>
        ) : (
          <>
            {/* Native Mobile Card View (< 768px) */}
            <div className="md:hidden divide-y divide-border">
              {runs.map((run) => (
                <article key={run.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono font-semibold text-xs text-foreground break-all">
                      {run.pipeline}
                    </span>
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-medium shrink-0 ${statusBadgeTone(
                        run.status
                      )}`}
                    >
                      {run.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground">
                    <span>
                      Rows upserted:{' '}
                      <strong className="text-foreground tabular-nums">{run.recordsUpserted}</strong>
                    </span>
                    <span>{formatShortDate(run.ranAt)}</span>
                  </div>

                  {run.notes && (
                    <p className="text-xs text-muted-foreground bg-muted/30 border border-border/70 rounded px-2.5 py-2 break-words">
                      {run.notes}
                    </p>
                  )}
                </article>
              ))}
            </div>

            {/* Desktop Table (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-secondary/40 font-mono uppercase text-[10px] text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-5 py-3">Pipeline</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Rows Upserted</th>
                    <th className="px-4 py-3">Notes</th>
                    <th className="px-4 py-3 text-right">Ran At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {runs.map((run) => (
                    <tr key={run.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="px-5 py-3 font-mono font-semibold text-foreground">
                        {run.pipeline}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-medium ${statusBadgeTone(
                            run.status
                          )}`}
                        >
                          {run.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">{run.recordsUpserted}</td>
                      <td className="px-4 py-3 text-muted-foreground">{run.notes || '—'}</td>
                      <td className="px-4 py-3 text-right font-mono text-muted-foreground whitespace-nowrap">
                        {formatShortDate(run.ranAt)}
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
