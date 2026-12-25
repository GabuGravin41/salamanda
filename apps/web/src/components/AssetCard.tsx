import React from 'react';
import Link from 'next/link';
import { Asset } from '@salamanda/shared-types';
import { StatusBadge } from './ui/StatusBadge';
import { SourceBadge } from './ui/SourceBadge';
import { formatAssetClassLabel, formatSectorLabel, formatCauseLabel } from '../lib/formatters';
import { ArrowUpRight, AlertOctagon } from 'lucide-react';

interface AssetCardProps {
  asset: Asset;
}

export function AssetCard({ asset }: AssetCardProps) {
  return (
    <div className="group relative bg-surface/70 hover:bg-surface border border-surface-border hover:border-slate-700 rounded-lg p-5 transition-all flex flex-col justify-between">
      <div>
        {/* Top Badges */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-surface border border-surface-border text-slate-400">
              {formatAssetClassLabel(asset.assetClass)}
            </span>
            <StatusBadge status={asset.status} />
          </div>
          <Link
            href={`/assets/${asset.slug}`}
            className="text-slate-500 hover:text-slate-300 transition-colors"
            title="View Asset Intelligence & Autopsy"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Title & Legal Name */}
        <Link href={`/assets/${asset.slug}`} className="block">
          <h3 className="text-base font-bold text-slate-100 group-hover:text-emerald-400 transition-colors tracking-tight">
            {asset.name}
          </h3>
          {asset.legalName && asset.legalName !== asset.name && (
            <p className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
              {asset.legalName}
            </p>
          )}
        </Link>

        {/* Sector & Location */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-2.5">
          <span className="text-slate-300 font-medium">{formatSectorLabel(asset.sector)}</span>
          <span>•</span>
          <span>Location and dates review pending</span>
        </div>

        {/* Summary Description */}
        <p className="text-xs text-slate-300 line-clamp-3 mt-3 leading-relaxed">
          Legacy summary withheld pending claim-by-claim source audit.
        </p>

        {/* Autopsy Cause Highlight */}
        {asset.autopsy && (
          <div className="mt-3.5 p-2.5 rounded-lg bg-rose-950/20 border border-rose-900/40 text-xs">
            <div className="flex items-center gap-1.5 text-rose-400 font-semibold mb-1">
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>Legacy autopsy · review pending</span>
            </div>
            <p className="text-rose-200/80 text-[11px] line-clamp-2">
              Findings are withheld until each claim is checked against its cited source.
            </p>
          </div>
        )}
      </div>

      {/* Footer Metrics & Citations */}
      <div className="mt-5 pt-4 border-t border-surface-border/60">
        <p className="mb-3 text-[10px] font-mono text-amber-300">Financial metrics withheld pending source audit.</p>

        {/* Primary Source Citation Badge */}
        {asset.primaryCitations[0] && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-slate-500 font-mono">Source listed · audit pending:</span>
            <SourceBadge
              tier={asset.primaryCitations[0].tier}
              title={asset.primaryCitations[0].title}
              url={asset.primaryCitations[0].url}
              refNumber={asset.primaryCitations[0].referenceNumber || asset.primaryCitations[0].publisher}
            />
          </div>
        )}
      </div>
    </div>
  );
}
