import React from 'react';
import { getAssets } from '@salamanda/database';
import { AssetRegistryTable } from '../../components/AssetRegistryTable';

export const revalidate = 60;

export default async function LandPage() {
  const allAssets = await getAssets();
  const landAssets = allAssets.filter(
    (a) => a.assetClass === 'LAND_BENCHMARK' || a.sector === 'REAL_ESTATE_LAND'
  );

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <div className="page-eyebrow">SPATIAL & REAL ESTATE INTELLIGENCE</div>
          <h1>Land & soil indices</h1>
          <p>
            Price per acre dynamics across prime commercial nodes, industrial Special Economic Zones (SEZs), and satellite corridors.
          </p>
        </div>
      </div>

      <div className="detail-notice border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
        Legacy land benchmarks are withheld until the original index, date, geography, and transaction-versus-asking-price basis are verified.
      </div>

      <AssetRegistryTable initialAssets={landAssets} defaultTab="Land benchmarks" />
    </div>
  );
}
