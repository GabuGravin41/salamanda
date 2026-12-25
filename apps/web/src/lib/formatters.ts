import { AutopsyCauseCategory, AssetClass, Sector } from '@salamanda/shared-types';

export function formatKES(amount?: number | null): string {
  if (amount === undefined || amount === null) return 'N/A';
  if (amount === 0) return 'KES 0';

  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000_000) {
    return `KES ${(amount / 1_000_000_000_000).toFixed(2)}T`;
  }
  if (abs >= 1_000_000_000) {
    return `KES ${(amount / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `KES ${(amount / 1_000_000).toFixed(2)}M`;
  }
  return `KES ${Math.round(amount).toLocaleString('en-KE')}`;
}

export function formatExactKES(amount?: number | null): string {
  if (amount === undefined || amount === null || !Number.isFinite(amount)) return 'N/A';
  return `KES ${Math.round(amount).toLocaleString('en-KE')}`;
}

export function formatShortDate(isoDate?: string | null): string {
  if (!isoDate) return 'Not supplied';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Not supplied';
  return d.toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone: 'Africa/Nairobi',
  });
}

export function formatCauseLabel(cause: AutopsyCauseCategory): string {
  switch (cause) {
    case 'GOVERNANCE_FRAUD':
      return 'Governance & Insider Fraud';
    case 'DEBT_OVERLEVERAGE':
      return 'Debt & Overleveraged Expansion';
    case 'REGULATORY_TAX_POLICY':
      return 'Fiscal & Tax Policy Shocks';
    case 'MARKET_DEMAND_SHIFT':
      return 'Market Shift & Import Competition';
    case 'POLITICAL_INTERFERENCE':
      return 'Political & Patronage Interference';
    case 'TECHNOLOGY_OBSOLESCENCE':
      return 'Technological Obsolescence';
    case 'SUPPLY_CHAIN_COLLAPSE':
      return 'Raw Material & Supply Disruption';
    default:
      return cause;
  }
}

export function formatAssetClassLabel(cls: AssetClass): string {
  switch (cls) {
    case 'ENTERPRISE_COLLAPSED':
      return 'Collapsed Enterprise';
    case 'ENTERPRISE_DISTRESSED':
      return 'Distressed / Receivership';
    case 'ENTERPRISE_ACTIVE':
      return 'Active Market Pillar';
    case 'INDUSTRIAL_IDLE':
      return 'Idle Industrial Plant';
    case 'LAND_BENCHMARK':
      return 'Land & Spatial Value';
    case 'SOVEREIGN_BOND':
      return 'Sovereign Treasury Bond';
    case 'MEGA_INFRASTRUCTURE':
      return 'Mega Infrastructure PPP';
    default:
      return cls;
  }
}

export function formatSectorLabel(sector: Sector): string {
  switch (sector) {
    case 'MANUFACTURING':
      return 'Manufacturing & Heavy Industry';
    case 'AGRIBUSINESS_FOOD':
      return 'Agribusiness & Food Processing';
    case 'RETAIL_FMCG':
      return 'Retail & Supermarkets';
    case 'FINANCIAL_SERVICES':
      return 'Financial Services & Banking';
    case 'AUTOMOTIVE_TRANSPORT':
      return 'Automotive & Mobility';
    case 'REAL_ESTATE_LAND':
      return 'Land & Real Estate';
    case 'TECHNOLOGY_FINTECH':
      return 'Technology & Telecoms';
    case 'ENERGY_INFRASTRUCTURE':
      return 'Energy & Tollways';
    case 'HEALTHCARE_PHARMA':
      return 'Healthcare & Pharmaceuticals';
    default:
      return sector;
  }
}
