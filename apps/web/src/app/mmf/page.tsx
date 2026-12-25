import React from 'react';
import { getLatestMMFRates } from '@salamanda/database';
import { MMFLeaderboard } from '../../components/MMFLeaderboard';

export const dynamic = 'force-dynamic';

export default async function MMFPage() {
  const rates = await getLatestMMFRates();

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <div className="text-xs font-mono uppercase text-primary font-semibold">
          COLLECTIVE INVESTMENT SCHEMES
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground mt-1">
          Kenyan Money Market Funds (CMA Licensed)
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Daily effective annual rates ranked by published net yield after 15% withholding tax, with explicit rate dates and primary source links.
        </p>
      </div>

      <MMFLeaderboard rates={rates} />
    </div>
  );
}
