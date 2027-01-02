'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bookmark,
  ExternalLink,
  Gavel,
  MapPin,
  Newspaper,
  Search,
  X,
} from 'lucide-react';
import {
  GAZETTE_CURATED_UPDATED_AT,
  GAZETTE_CURRENT_ISSUE,
  filterGazetteNotices,
  formatGazetteKES,
  gazetteNotices as defaultCuratedNotices,
  type GazetteNotice,
  type NoticeType,
} from '../lib/gazette/notices';
import { formatShortDate } from '../lib/formatters';

interface GazetteNewspaperDeskProps {
  initialNotices?: GazetteNotice[];
  source?: 'live' | 'curated';
  lastUpdated?: string;
  issue?: string;
}

const NOTICE_TYPES: Array<'All' | NoticeType> = [
  'All',
  'Auction',
  'Winding-Up',
  'Receivership',
  'Estate',
  'Charge Discharge',
  'Appointment',
];

const SAVED_KEY = 'salamanda-gazette-saved-v1';

function typeTone(type: NoticeType): string {
  switch (type) {
    case 'Auction':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/60';
    case 'Winding-Up':
      return 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60';
    case 'Receivership':
      return 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900/60';
    case 'Estate':
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700';
    case 'Charge Discharge':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/60';
    case 'Appointment':
      return 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900/60';
  }
}

export function GazetteNewspaperDesk({
  initialNotices = defaultCuratedNotices,
  source = 'curated',
  lastUpdated = GAZETTE_CURATED_UPDATED_AT,
  issue = GAZETTE_CURRENT_ISSUE,
}: GazetteNewspaperDeskProps) {
  const notices = initialNotices.length > 0 ? initialNotices : defaultCuratedNotices;
  const [query, setQuery] = useState('');
  const [activeType, setActiveType] = useState<'All' | NoticeType>('All');
  const [county, setCounty] = useState('All counties');
  const [onlySaved, setOnlySaved] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<GazetteNotice | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedIds(parsed.filter((x) => typeof x === 'string'));
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Close Notice Reader modal on Escape key
  useEffect(() => {
    if (!selected) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selected]);

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const counties = useMemo(() => {
    const uniq = Array.from(new Set(notices.map((n) => n.county))).sort();
    return ['All counties', ...uniq];
  }, [notices]);

  const availableCategories = useMemo(() => {
    const present = new Set(notices.map((n) => n.type));
    return NOTICE_TYPES.filter((t) => t === 'All' || present.has(t));
  }, [notices]);

  const filtered = useMemo(
    () => filterGazetteNotices(notices, query, activeType, county, onlySaved, savedIds),
    [notices, query, activeType, county, onlySaved, savedIds]
  );

  const auctionNotices = useMemo(
    () => notices.filter((n) => n.type === 'Auction' && typeof n.reservePrice === 'number'),
    [notices]
  );

  const totalAuctionValue = useMemo(
    () => auctionNotices.reduce((sum, n) => sum + (n.reservePrice ?? 0), 0),
    [auctionNotices]
  );

  const leadNotices = useMemo(() => notices.slice(0, 3), [notices]);
  const formattedUpdated = formatShortDate(lastUpdated);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Editorial Broadsheet Masthead */}
      <header className="border-b-2 border-foreground/80 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-muted-foreground border-b border-border pb-2.5">
          <span className="inline-flex items-center gap-1.5">
            <Newspaper size={13} className="text-primary shrink-0" />
            <span>Salamanda Gazette Desk · Free Public Edition</span>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-semibold tracking-wider ${
                source === 'live'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  source === 'live' ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-amber-600 dark:bg-amber-400'
                }`}
              />
              {source === 'live' ? `Live Feed · ${formattedUpdated}` : `Curated Edition · ${formattedUpdated}`}
            </span>
            <span>{issue} · Republic of Kenya</span>
          </div>
        </div>

        <div className="mt-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
              The Kenya Gazette Dispatch
            </h1>
            <p className="mt-1.5 max-w-2xl text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Bank auctions, High Court winding-up petitions, corporate receiverships, succession
              estates, and charge discharges — indexed cleanly for investors, lawyers, credit
              officers, and everyday Kenyans. Always free to read.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="https://new.kenyalaw.org/gazettes/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
            >
              Official Kenya Law Gazette
              <ExternalLink size={12} />
            </a>
            <Link
              href="/autopsies"
              className="inline-flex items-center gap-1.5 rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Read Corporate Autopsies
            </Link>
          </div>
        </div>
      </header>

      {/* Transparent Freshness & Source Disclosure */}
      <div className="rounded border border-border bg-muted/60 px-3.5 sm:px-4 py-2.5 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
        <span>
          {source === 'live' ? (
            <>
              <strong className="text-foreground">Live Weekly Ingestion:</strong> Indexed
              automatically from official Kenya Gazette PDFs (last synced {formattedUpdated}, PII
              scrubbed). Always verify legal dates against the Government Printer issue on{' '}
            </>
          ) : (
            <>
              <strong className="text-foreground">Curated Reference Edition:</strong> Displaying
              curated edition ({issue}) while awaiting the next weekly Kenya Gazette PDF sync.
              Always verify legal dates against the official Government Printer issue on{' '}
            </>
          )}
          <a
            href="https://new.kenyalaw.org/gazettes/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-foreground"
          >
            new.kenyalaw.org
          </a>
          .
        </span>
      </div>

      {/* Front-Page Broadsheet Metric Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border border border-border rounded-md overflow-hidden">
        <div className="p-3 sm:p-4 bg-card min-w-0">
          <div className="text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Edition Notices
          </div>
          <div className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-foreground tabular-nums">
            {notices.length}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            {Math.max(availableCategories.length - 1, 1)} statutory categories
          </div>
        </div>
        <div className="p-3 sm:p-4 bg-card min-w-0">
          <div className="text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Auction Reserve Pool
          </div>
          <div className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-foreground tabular-nums truncate">
            {totalAuctionValue > 0 ? formatGazetteKES(totalAuctionValue) : '—'}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            Across {auctionNotices.length} advertised parcels
          </div>
        </div>
        <div className="p-3 sm:p-4 bg-card min-w-0">
          <div className="text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Insolvency &amp; Receivership
          </div>
          <div className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-foreground tabular-nums">
            {notices.filter((n) => n.type === 'Winding-Up' || n.type === 'Receivership').length}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            Active corporate distress filings
          </div>
        </div>
        <div className="p-3 sm:p-4 bg-card min-w-0">
          <div className="text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Your Saved Clipping Desk
          </div>
          <div className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-primary tabular-nums">
            {savedIds.length}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Saved locally in browser</div>
        </div>
      </section>

      {/* Top Front-Page Dispatches (Newspaper 3-Column Lead) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground font-semibold">
            Lead Dispatches This Edition
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {leadNotices.map((item) => (
            <article
              key={item.id}
              onClick={() => setSelected(item)}
              className="cursor-pointer bg-card border border-border rounded-md p-4 sm:p-5 hover:border-foreground/40 transition-colors flex flex-col justify-between gap-3 min-w-0"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 text-[10.5px] font-medium border rounded ${typeTone(
                      item.type
                    )}`}
                  >
                    {item.type}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {item.gazetteNo}
                  </span>
                </div>
                <h3 className="font-serif text-lg font-semibold text-foreground leading-snug break-words">
                  {item.debtor}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                  {item.summary ? (
                    item.summary
                  ) : (
                    <>
                      Creditor:{' '}
                      <strong className="text-foreground font-medium">{item.creditor}</strong>
                      {item.lr ? ` · ${item.lr} (${item.acreage})` : ''}
                    </>
                  )}
                </p>
              </div>
              <div className="pt-3 border-t border-border flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1 text-muted-foreground truncate">
                  <MapPin size={12} className="shrink-0" /> {item.county}
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums shrink-0">
                  {item.reservePrice ? formatGazetteKES(item.reservePrice) : item.eventDate}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Interactive Gazette Registry Filter Bar */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {availableCategories.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveType(t)}
                className={`px-2.5 sm:px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                  activeType === t
                    ? 'bg-foreground text-background'
                    : 'bg-card border border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
            <div className="relative w-full sm:w-64 min-w-0">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search debtor, bank, LR no., law firm..."
                aria-label="Search Kenya Gazette notices"
                className="h-9 sm:h-8 w-full rounded border border-border bg-card pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground/50"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={county}
                onChange={(e) => setCounty(e.target.value)}
                aria-label="Filter by county"
                className="h-9 sm:h-8 flex-1 sm:flex-initial min-w-0 rounded border border-border bg-card px-2.5 text-xs text-foreground focus:outline-none"
              >
                {counties.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setOnlySaved((v) => !v)}
                className={`h-9 sm:h-8 px-3 rounded border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                  onlySaved
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                <Bookmark size={12} />
                Saved ({savedIds.length})
              </button>
            </div>
          </div>
        </div>

        {/* Broadsheet Ledger: Native Mobile Cards (< 768px) + Desktop Table (>= 768px) */}
        <div className="bg-card border border-border rounded-md overflow-hidden">
          {/* Mobile Card List (< 768px) */}
          <div className="md:hidden divide-y divide-border">
            {filtered.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-muted-foreground">
                No gazette notices match your current filters.
              </div>
            ) : (
              filtered.map((n) => {
                const isSaved = savedIds.includes(n.id);
                return (
                  <article
                    key={n.id}
                    onClick={() => setSelected(n)}
                    className="p-4 space-y-2.5 hover:bg-muted/30 cursor-pointer transition-colors"
                  >
                    {/* Header: Category, Gazette No., Clip Button */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-[10.5px] font-medium border rounded ${typeTone(
                            n.type
                          )}`}
                        >
                          {n.type}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {n.gazetteNo}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={isSaved ? 'Remove clipping' : 'Save clipping'}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSave(n.id);
                        }}
                        className={`p-1.5 rounded transition-colors cursor-pointer shrink-0 ${
                          isSaved
                            ? 'text-primary bg-primary/10'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
                      </button>
                    </div>

                    {/* Subject / Debtor */}
                    <div>
                      <h3 className="font-semibold text-sm text-foreground leading-snug break-words">
                        {n.debtor}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5 break-words">
                        <span className="text-foreground/85">{n.creditor}</span>
                        {n.court ? ` · ${n.court}` : ''}
                      </p>
                      {(n.auctioneer || n.lawFirm) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground mt-1">
                          {n.auctioneer && (
                            <span className="inline-flex items-center gap-1">
                              <Gavel size={10} className="shrink-0" /> {n.auctioneer}
                            </span>
                          )}
                          {n.lawFirm && <span>{n.lawFirm}</span>}
                        </div>
                      )}
                    </div>

                    {/* Footer: County/Parcel + Reserve/Date */}
                    <div className="pt-2 border-t border-border/70 flex items-end justify-between gap-3 text-xs">
                      <div className="min-w-0 text-muted-foreground">
                        <div className="inline-flex items-center gap-1 text-foreground/90">
                          <MapPin size={11} className="shrink-0 text-muted-foreground" />
                          <span className="truncate">{n.county}</span>
                        </div>
                        {n.lr && (
                          <div className="font-mono text-[10.5px] text-muted-foreground truncate mt-0.5">
                            {n.lr}
                            {n.acreage ? ` · ${n.acreage}` : ''}
                          </div>
                        )}
                      </div>

                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="font-semibold text-foreground text-xs">
                          {n.reservePrice ? formatGazetteKES(n.reservePrice) : '—'}
                        </div>
                        <div className="text-[10.5px] text-muted-foreground">{n.eventDate}</div>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Desktop Table (>= 768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10.5px] font-mono uppercase tracking-wider text-muted-foreground">
                  <th className="py-2.5 px-4">Gazette No.</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Subject / Entity</th>
                  <th className="py-2.5 px-4">Creditor / Court</th>
                  <th className="py-2.5 px-4">County &amp; Parcel</th>
                  <th className="py-2.5 px-4 text-right">Reserve / Date</th>
                  <th className="py-2.5 px-3 text-center">Clip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-muted-foreground">
                      No gazette notices match your current filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((n) => {
                    const isSaved = savedIds.includes(n.id);
                    return (
                      <tr
                        key={n.id}
                        onClick={() => setSelected(n)}
                        className="hover:bg-muted/40 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-[11.5px] text-muted-foreground whitespace-nowrap">
                          {n.gazetteNo}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 text-[10.5px] font-medium border rounded ${typeTone(
                              n.type
                            )}`}
                          >
                            {n.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-medium text-foreground">
                          <div>{n.debtor}</div>
                          {n.auctioneer && (
                            <div className="text-[11px] text-muted-foreground mt-0.5 inline-flex items-center gap-1">
                              <Gavel size={10} /> {n.auctioneer}
                            </div>
                          )}
                          {n.lawFirm && (
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              {n.lawFirm}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">
                          <div className="text-foreground/90">{n.creditor}</div>
                          {n.court && <div className="text-[11px] mt-0.5">{n.court}</div>}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">
                          <div className="text-foreground/90">{n.county}</div>
                          {n.lr && (
                            <div className="font-mono text-[11px] mt-0.5">
                              {n.lr}
                              {n.acreage ? ` · ${n.acreage}` : ''}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono whitespace-nowrap tabular-nums">
                          <div className="font-semibold text-foreground">
                            {n.reservePrice ? formatGazetteKES(n.reservePrice) : '—'}
                          </div>
                          <div className="text-[11px] text-muted-foreground">{n.eventDate}</div>
                        </td>
                        <td
                          className="py-3 px-3 text-center"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSave(n.id);
                          }}
                        >
                          <button
                            type="button"
                            aria-label={isSaved ? 'Remove clipping' : 'Save clipping'}
                            className={`p-1.5 rounded transition-colors cursor-pointer ${
                              isSaved
                                ? 'text-primary bg-primary/10'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Sister Ecosystem Editorial Footer (Free Newspaper -> Paid Utility Funnel) */}
      <section className="border-t border-border pt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <a
          href="https://www.proq.co.ke"
          target="_blank"
          rel="noopener noreferrer"
          className="bg-card border border-border rounded-md p-4 hover:border-foreground/40 transition-colors flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-primary font-semibold">
              Also from our Nairobi Desk · Public Procurement
            </div>
            <div className="font-serif text-base font-semibold text-foreground mt-0.5">
              proQ Kenya — Daily PPIP &amp; 47-County Tender Intelligence
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Search 600+ live Kenyan tenders, check bid readiness, and generate PPRA 2015 draft bid
              packs.
            </p>
          </div>
          <ExternalLink size={15} className="text-muted-foreground shrink-0" />
        </a>

        <a
          href="https://www.mizani.ke"
          target="_blank"
          rel="noopener noreferrer"
          className="bg-card border border-border rounded-md p-4 hover:border-foreground/40 transition-colors flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-primary font-semibold">
              Also from our Nairobi Desk · Export Agriculture
            </div>
            <div className="font-serif text-base font-semibold text-foreground mt-0.5">
              Mizani — Avocado &amp; Horticulture Export Verification
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Pre-harvest dry-matter gates, EU/UK MRL spray checks, WhatsApp e-GRNs, and Container
              Defense PDFs.
            </p>
          </div>
          <ExternalLink size={15} className="text-muted-foreground shrink-0" />
        </a>
      </section>

      {/* Notice Reader Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="notice-reader-title"
            className="bg-card border border-border rounded-md max-w-lg w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 text-[10.5px] font-medium border rounded ${typeTone(
                      selected.type
                    )}`}
                  >
                    {selected.type}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {selected.gazetteNo} · {selected.issue}
                  </span>
                </div>
                <h3
                  id="notice-reader-title"
                  className="font-serif text-lg sm:text-xl font-semibold text-foreground mt-2 break-words"
                >
                  {selected.debtor}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSelected(null)}
                className="p-1 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {selected.summary && (
              <p className="text-xs text-muted-foreground leading-relaxed bg-muted/40 border border-border rounded p-3">
                {selected.summary}
              </p>
            )}

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-muted-foreground font-mono uppercase text-[10px]">Creditor</dt>
                <dd className="font-medium text-foreground mt-0.5">{selected.creditor}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground font-mono uppercase text-[10px]">County</dt>
                <dd className="font-medium text-foreground mt-0.5">{selected.county}</dd>
              </div>
              {selected.lr && (
                <div>
                  <dt className="text-muted-foreground font-mono uppercase text-[10px]">
                    Land Reference
                  </dt>
                  <dd className="font-mono font-medium text-foreground mt-0.5 break-words">
                    {selected.lr} {selected.acreage ? `(${selected.acreage})` : ''}
                  </dd>
                </div>
              )}
              {selected.reservePrice && (
                <div>
                  <dt className="text-muted-foreground font-mono uppercase text-[10px]">
                    Reserve Price
                  </dt>
                  <dd className="font-mono font-semibold text-foreground mt-0.5 tabular-nums">
                    {formatGazetteKES(selected.reservePrice)}
                  </dd>
                </div>
              )}
              {selected.auctioneer && (
                <div>
                  <dt className="text-muted-foreground font-mono uppercase text-[10px]">
                    Auctioneer
                  </dt>
                  <dd className="font-medium text-foreground mt-0.5">{selected.auctioneer}</dd>
                </div>
              )}
              {selected.lawFirm && (
                <div>
                  <dt className="text-muted-foreground font-mono uppercase text-[10px]">Law Firm</dt>
                  <dd className="font-medium text-foreground mt-0.5">{selected.lawFirm}</dd>
                </div>
              )}
              {selected.court && (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground font-mono uppercase text-[10px]">
                    Court / Cause No.
                  </dt>
                  <dd className="font-medium text-foreground mt-0.5">{selected.court}</dd>
                </div>
              )}
              <div>
                <dt className="text-muted-foreground font-mono uppercase text-[10px]">
                  Scheduled Date
                </dt>
                <dd className="font-mono font-medium text-foreground mt-0.5">
                  {selected.eventDate}
                </dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => toggleSave(selected.id)}
                className="inline-flex items-center gap-1.5 rounded border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <Bookmark
                  size={13}
                  fill={savedIds.includes(selected.id) ? 'currentColor' : 'none'}
                />
                {savedIds.includes(selected.id) ? 'Saved to Clippings' : 'Save Clipping'}
              </button>
              <a
                href={selected.sourceUrl || 'https://new.kenyalaw.org/gazettes/'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                Verify in Official Gazette
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
