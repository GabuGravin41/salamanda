import React from 'react';
import { ValuationPoint } from '@salamanda/shared-types';

interface ValuationTrackerProps {
  history: ValuationPoint[];
  assetName: string;
}

export function ValuationTracker(_props: ValuationTrackerProps) {
  return (
    <div className="bg-surface/80 border border-surface-border rounded-xl p-6">
      <h4 className="text-sm font-mono uppercase tracking-wider text-slate-200 font-bold">Valuation history withheld</h4>
      <p className="mt-2 text-xs text-slate-400">Historical figures and citations are being checked. No valuation series is shown until the records pass source audit.</p>
    </div>
  );
}
