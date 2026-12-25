import React from 'react';
import { getAutopsies, getAssets } from '@salamanda/database';
import { AssetRegistryTable } from '../../components/AssetRegistryTable';
import { formatSectorLabel } from '../../lib/formatters';
import { FileText, ShieldCheck, MapPin, ArrowUpRight, Scale } from 'lucide-react';
import Link from 'next/link';

export const revalidate = 60;

export default async function AutopsiesPage() {
  const [autopsyList, assets] = await Promise.all([
    getAutopsies(),
    getAssets(),
  ]);

  return (
    <div className="space-y-8">
      {/* Page Heading */}
      <div className="page-heading">
        <div>
          <div className="page-eyebrow">FORENSIC INTELLIGENCE</div>
          <h1>Corporate autopsies</h1>
          <p>Legacy failure records are withheld from analysis pending source review.</p>
        </div>
      </div>

      {/* Autopsy Macro Summary */}
      <div className="autopsy-summary">
        <div>
          <span>LEGACY AUTOPSY PROFILES</span>
          <strong>{autopsyList.length}</strong>
        </div>
        <div>
          <span>ENTERPRISE VALUE DESTROYED</span>
          <strong>Not audited</strong>
        </div>
        <div>
          <span>CREDITOR EXPOSURE</span>
          <strong>Not audited</strong>
        </div>
        <p>
          Legacy summaries and figures are withheld until each claim is matched to its cited source.
        </p>
      </div>

      {/* Registry Table in Autopsies Mode */}
      <AssetRegistryTable initialAssets={assets} autopsiesOnly={true} />

      {/* Forensic Case Study Dossiers */}
      <div className="space-y-6 pt-6">
        <div className="section-heading">
          <div>
            <h2>Legacy Case Records ({autopsyList.length})</h2>
            <p>Failure narratives and citations are pending claim-by-claim review.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {autopsyList.map(({ asset, autopsy }) => (
            <article key={asset.id} className="research-card flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="small-label">Legacy record · review pending</span>
                  <span className="status-badge status-distressed">
                    <span />
                    {asset.status.replace(/_/g, ' ')}
                  </span>
                </div>

                <h2>{asset.name}</h2>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                  <MapPin size={12} />
                  <span>{asset.county || 'Kenya'}</span>
                  <span>·</span>
                  <span>Dates pending source review</span>
                </div>

                <div className="mt-4 p-3 rounded bg-muted/50 border border-border">
                  <span className="text-[10px] font-mono text-primary font-semibold block mb-1">
                    AUTOPSY CONTENT WITHHELD
                  </span>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    Failure classification and narrative await source audit.
                  </p>
                </div>

                <div className="allocator-numbers mt-4">
                  <div>
                    <span className="detail-label">PEAK VALUATION</span>
                    <strong className="text-sm font-mono">Not audited</strong>
                  </div>
                  <div>
                    <span className="detail-label">DEBT AT COLLAPSE</span>
                    <strong className="text-sm font-mono text-foreground">Not audited</strong>
                  </div>
                </div>

                {autopsy.citations && autopsy.citations.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-border flex items-center gap-2 text-xs text-muted-foreground">
                    <Scale size={13} className="text-primary shrink-0" />
                    <span className="font-mono truncate">Listed citation · audit pending</span>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-border mt-5">
                <Link
                  href={`/assets/${asset.slug}`}
                  className="card-action text-xs font-semibold"
                >
                  <span>Open forensic autopsy brief</span>
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
