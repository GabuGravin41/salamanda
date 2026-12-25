import React from 'react';
import { getActiveBonds } from '@salamanda/database';
import { BondLadderPlanner } from '../../components/BondLadderPlanner';

export const dynamic = 'force-dynamic';

export default async function LadderPage() {
  const bonds = await getActiveBonds();

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <div className="text-xs font-mono uppercase text-primary font-semibold">
          PASSIVE INCOME ARCHITECTURE
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground mt-1">
          Kenyan Bond Ladder &amp; Monthly Coupon Calendar
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Stack live CBK Infrastructure Bonds (0% WHT) and Fixed Coupon Bonds across staggered maturity months to map exact net monthly cashflow.
        </p>
      </div>

      <BondLadderPlanner bonds={bonds} />
    </div>
  );
}
