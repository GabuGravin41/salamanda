import React from 'react';
import { getActiveBonds } from '@salamanda/database';
import { BondPricingExplorer } from '../../components/BondPricingExplorer';

export const dynamic = 'force-dynamic';

export default async function BondsPage() {
  const bonds = await getActiveBonds();

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <div className="text-xs font-mono uppercase text-primary font-semibold">
          SOVEREIGN FIXED INCOME
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground mt-1">
          Kenyan Sovereign Bonds & Tax-Free IFBs
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Active CBK Treasury Bonds filtered to exclude matured issues, with Kenyan Income Tax Act WHT rates (0% IFB, 10% ≥10yr FXD, 15% &lt;10yr FXD).
        </p>
      </div>

      <BondPricingExplorer bonds={bonds} />
    </div>
  );
}
