'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  ArrowUpRight,
  MapPin,
  Building2,
  Landmark,
  TrendingUp,
  Newspaper,
  ShieldCheck,
} from 'lucide-react';
import type { Asset, InstitutionalPlayer } from '@salamanda/shared-types';
import type { BondDTO, MMFRateDTO } from '@salamanda/database';
import type { GazetteNotice } from '../lib/gazette/notices';
import { formatSectorLabel } from '../lib/formatters';
import { rankSearchResults, SearchField } from '../lib/search-ranking';

interface SearchResult {
  id: string;
  name: string;
  type: 'bond' | 'mmf' | 'gazette' | 'asset' | 'player';
  badge: string;
  detail: string;
  searchFields: SearchField[];
  destination: string;
}

interface GlobalSearchDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GlobalSearchDialog({ isOpen, onClose }: GlobalSearchDialogProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [catalog, setCatalog] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTimeout(() => inputRef.current?.focus(), 50);

    if (catalog.length > 0) return;
    setLoading(true);
    setLoadError('');

    const fetchJson = <T,>(url: string) =>
      fetch(url).then((response) => {
        if (!response.ok) throw new Error(`${url} unavailable`);
        return response.json() as Promise<T>;
      });

    Promise.allSettled([
      fetchJson<{ data?: BondDTO[] }>('/api/bonds'),
      fetchJson<{ data?: MMFRateDTO[] }>('/api/mmf'),
      fetchJson<{ data?: GazetteNotice[] }>('/api/gazette'),
      fetchJson<{ data?: Asset[] }>('/api/assets'),
      fetchJson<{ data?: InstitutionalPlayer[] }>('/api/players'),
    ])
      .then(([bondsRes, mmfRes, gazetteRes, assetRes, playerRes]) => {
        const allFailed = [bondsRes, mmfRes, gazetteRes, assetRes, playerRes].every(
          (r) => r.status === 'rejected',
        );
        if (allFailed) {
          throw new Error('Search indexes unavailable');
        }

        const bonds: SearchResult[] = (
          bondsRes.status === 'fulfilled' ? bondsRes.value.data ?? [] : []
        ).map((bond) => ({
          id: `bond-${bond.issueNumber}`,
          name: bond.issueNumber,
          type: 'bond',
          badge: bond.isTaxExempt ? 'IFB · 0% WHT' : `${bond.bondType} · ${bond.withholdingTaxPercent}% WHT`,
          detail: `Coupon ${bond.couponRate.toFixed(2)}%${
            bond.taxEquivalentYield !== null ? ` · TEY ${bond.taxEquivalentYield.toFixed(2)}%` : ''
          } · ${bond.remainingTenorYears} yrs left`,
          searchFields: [
            { text: bond.issueNumber, weight: 16 },
            { text: `${bond.bondType} sovereign bond treasury ${bond.isTaxExempt ? 'tax free ifb infrastructure' : 'fxd'}`, weight: 8 },
          ],
          destination: '/bonds',
        }));

        const mmfs: SearchResult[] = (
          mmfRes.status === 'fulfilled' ? mmfRes.value.data ?? [] : []
        ).map((fund) => ({
          id: `mmf-${fund.fundSlug}`,
          name: fund.fundName,
          type: 'mmf',
          badge: `MMF · ${fund.netEffectiveRate.toFixed(2)}% NET`,
          detail: `${fund.managerName} · Gross ${fund.effectiveAnnualRate.toFixed(2)}% EAR`,
          searchFields: [
            { text: fund.fundName, weight: 16 },
            { text: fund.managerName, weight: 11 },
            { text: 'mmf money market fund yield cma', weight: 6 },
          ],
          destination: '/mmf',
        }));

        const gazette: SearchResult[] = (
          gazetteRes.status === 'fulfilled' ? gazetteRes.value.data ?? [] : []
        ).map((notice) => ({
          id: `gazette-${notice.id}`,
          name: notice.debtor,
          type: 'gazette',
          badge: notice.type.toUpperCase(),
          detail: `${notice.gazetteNo} · ${notice.county} · ${notice.creditor}`,
          searchFields: [
            { text: notice.debtor, weight: 15 },
            { text: notice.gazetteNo, weight: 14 },
            { text: `${notice.creditor} ${notice.county} ${notice.type}`, weight: 9 },
            { text: `${notice.lr ?? ''} ${notice.auctioneer ?? ''} ${notice.lawFirm ?? ''}`, weight: 7 },
            { text: notice.summary ?? '', weight: 3 },
          ],
          destination: '/gazette',
        }));

        const assets: SearchResult[] = (
          assetRes.status === 'fulfilled' ? assetRes.value.data ?? [] : []
        ).map((asset) => ({
          id: `asset-${asset.id}`,
          name: asset.name,
          type: 'asset',
          badge: asset.status.replace(/_/g, ' '),
          detail: `${formatSectorLabel(asset.sector)} · ${asset.county}`,
          searchFields: [
            { text: asset.name, weight: 14 },
            { text: asset.legalName ?? '', weight: 12 },
            { text: asset.slug.replace(/-/g, ' '), weight: 9 },
            { text: `${asset.sector} ${asset.subsector} ${asset.county}`, weight: 5 },
            { text: asset.status, weight: 3 },
          ],
          destination: `/assets/${asset.slug}`,
        }));

        const players: SearchResult[] = (
          playerRes.status === 'fulfilled' ? playerRes.value.data ?? [] : []
        ).map((player) => ({
          id: `player-${player.id}`,
          name: player.name,
          type: 'player',
          badge: 'POWER PLAYER',
          detail: `${player.playerType.replace(/_/g, ' ')} · ${player.headquarters}`,
          searchFields: [
            { text: player.name, weight: 14 },
            { text: (player.aliases ?? []).join(' '), weight: 12 },
            { text: player.slug.replace(/-/g, ' '), weight: 9 },
            { text: player.leadership, weight: 7 },
            { text: player.keyHoldings.map((holding) => holding.assetName).join(' '), weight: 7 },
            { text: `${player.playerType} ${player.headquarters}`, weight: 5 },
          ],
          destination: `/players?search=${encodeURIComponent(player.name)}`,
        }));

        setCatalog([...bonds, ...mmfs, ...gazette, ...assets, ...players]);
      })
      .catch(() => {
        setLoadError('Search is temporarily unavailable. Please try again.');
      })
      .finally(() => setLoading(false));
  }, [isOpen, catalog.length]);

  useEffect(() => {
    setResults(
      rankSearchResults(catalog, query, (result) => result.searchFields, (result) => result.name, 10),
    );
  }, [query, catalog]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const renderIcon = (type: SearchResult['type']) => {
    switch (type) {
      case 'bond':
        return <Landmark size={10} className="shrink-0 text-primary" />;
      case 'mmf':
        return <TrendingUp size={10} className="shrink-0 text-emerald-600 dark:text-emerald-400" />;
      case 'gazette':
        return <Newspaper size={10} className="shrink-0 text-amber-600 dark:text-amber-400" />;
      case 'player':
        return <Building2 size={10} className="shrink-0" />;
      default:
        return <MapPin size={10} className="shrink-0" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-16 sm:pt-20 p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search Salamanda"
        className="glass-panel bg-card text-card-foreground border border-border rounded-lg shadow-2xl w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-muted/40">
          <Search size={16} className="text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search bonds, MMFs, Gazette notices, assets, or players…"
            aria-label="Search bonds, MMFs, Gazette notices, assets, or players"
            className="w-full bg-transparent border-0 outline-none text-xs text-foreground placeholder:text-muted-foreground"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
          <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-card border border-border rounded text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-[400px] overflow-y-auto divide-y divide-border/60">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Loading market &amp; Gazette index...
            </div>
          ) : loadError ? (
            <div className="p-8 text-center text-xs text-muted-foreground">{loadError}</div>
          ) : results.length > 0 ? (
            results.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onClose();
                  router.push(r.destination);
                }}
                className="w-full flex items-center justify-between gap-3 p-3.5 hover:bg-muted/60 transition-colors text-left group cursor-pointer"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                      {r.name}
                    </strong>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded border border-border bg-muted/60 text-muted-foreground shrink-0">
                      {r.badge}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground truncate">
                    {renderIcon(r.type)}
                    <span className="truncate">{r.detail}</span>
                  </div>
                </div>

                <ArrowUpRight
                  size={14}
                  className="text-muted-foreground group-hover:text-primary transition-colors shrink-0"
                />
              </button>
            ))
          ) : (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No matching records found for &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-2 border-t border-border bg-muted/30 flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground">
          <span>{catalog.length} indexed bonds, MMFs, Gazette notices &amp; dossiers</span>
          <span className="flex items-center gap-1">
            <ShieldCheck size={11} className="text-primary" />
            Source-cited Kenyan public records
          </span>
        </div>
      </div>
    </div>
  );
}
