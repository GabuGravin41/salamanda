import React from 'react';
import { getAssets } from '@salamanda/database';
import { AssetRegistryTable } from '../../components/AssetRegistryTable';

export const revalidate = 60;

export default async function InfrastructurePage() {
  const allAssets = await getAssets();
  const infraAssets = allAssets.filter(
    (a) => a.assetClass === 'SOVEREIGN_BOND' || a.assetClass === 'MEGA_INFRASTRUCTURE' || a.sector === 'ENERGY_INFRASTRUCTURE'
  );

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <div className="page-eyebrow">SOVEREIGN DEBT & PPP CONCESSIONS</div>
          <h1>Infrastructure & sovereign assets</h1>
          <p>
            Tracking the largest capital magnets in the Kenyan economy: mega concessions, public debt, and transport corridors.
          </p>
        </div>
      </div>

      <div className="detail-notice border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
        Legacy infrastructure and sovereign figures are withheld pending verification against current Treasury, regulator, and operator documents.
      </div>

      <AssetRegistryTable initialAssets={infraAssets} defaultTab="Infrastructure" />
    </div>
  );
}
