/**
 * Kenyan Fixed-Income & Capital Markets Financial Math Utilities
 *
 * Statutory Kenyan Withholding Tax (WHT) rates under the Income Tax Act:
 * - Infrastructure Bonds (IFBs): 0% (Tax-Exempt)
 * - Fixed Coupon Treasury Bonds (FXDs) with original tenor >= 10 years: 10%
 * - Fixed Coupon Treasury Bonds (FXDs) with original tenor < 10 years: 15%
 * - Treasury Bills (91, 182, 364 days): 15%
 * - CMA-Licensed Money Market Funds (MMFs): 15%
 * - NSE Listed Equity Dividends: 5% (Kenyan / EAC residents), 15% (Non-residents)
 */

export function getKenyanBondWhtPercent(
  bondType: string,
  originalTenorYears: number,
  isTaxExempt = false
): number {
  if (isTaxExempt || bondType.toUpperCase() === 'IFB') {
    return 0;
  }
  if (bondType.toUpperCase() === 'FXD' && originalTenorYears >= 10) {
    return 10;
  }
  return 15;
}

export function calculateNetYield(grossYieldPercent: number, whtPercent: number): number {
  return Number((grossYieldPercent * (1 - whtPercent / 100)).toFixed(2));
}

/**
 * Normalizes any bond yield to the gross yield a standard 15%-WHT instrument
 * (such as a T-Bill, MMF, or <10yr FXD) would have to pay to match the same net return.
 */
export function calculateTaxEquivalentYield(
  grossYieldPercent: number,
  whtPercent: number,
  benchmarkWhtPercent = 15
): number {
  const netYield = grossYieldPercent * (1 - whtPercent / 100);
  const benchmarkFactor = 1 - benchmarkWhtPercent / 100;
  if (benchmarkFactor <= 0) return Number(grossYieldPercent.toFixed(2));
  return Number((netYield / benchmarkFactor).toFixed(2));
}

/**
 * Calculates Dirty Price = Clean Price + Accrued Interest (Actual/365 semi-annual coupon basis).
 */
export function calculateDirtyPrice(
  cleanPrice: number,
  couponRatePercent: number,
  daysSinceLastCoupon: number
): number {
  const accruedInterest = (couponRatePercent / 2) * (Math.max(0, daysSinceLastCoupon) / 182.5);
  return Number((cleanPrice + accruedInterest).toFixed(4));
}

export function calculateAnnualNetCashflow(
  principalKES: number,
  grossYieldPercent: number,
  whtPercent: number
): number {
  if (!Number.isFinite(principalKES) || principalKES <= 0) return 0;
  const netRate = grossYieldPercent * (1 - whtPercent / 100);
  return Math.round((principalKES * netRate) / 100);
}

export interface TBillReturnBreakdown {
  faceValueKES: number;
  purchasePriceKES: number;
  grossInterestKES: number;
  withholdingTaxKES: number;
  netInterestKES: number;
  effectiveNetAnnualRate: number;
}

/**
 * Computes Kenyan Treasury Bill purchase price & net payout using CBK Actual/365 convention.
 */
export function calculateTBillReturn(
  faceValueKES: number,
  annualRatePercent: number,
  tenorDays: number,
  whtPercent = 15
): TBillReturnBreakdown {
  if (!Number.isFinite(faceValueKES) || faceValueKES <= 0) {
    return {
      faceValueKES: 0,
      purchasePriceKES: 0,
      grossInterestKES: 0,
      withholdingTaxKES: 0,
      netInterestKES: 0,
      effectiveNetAnnualRate: 0,
    };
  }
  const r = annualRatePercent / 100;
  const t = tenorDays / 365;
  const pricePer100 = 100 / (1 + r * t);
  const purchasePriceKES = Math.round((faceValueKES * pricePer100) / 100);
  const grossInterestKES = faceValueKES - purchasePriceKES;
  const withholdingTaxKES = Math.round((grossInterestKES * whtPercent) / 100);
  const netInterestKES = grossInterestKES - withholdingTaxKES;
  const effectiveNetAnnualRate = calculateNetYield(annualRatePercent, whtPercent);

  return {
    faceValueKES,
    purchasePriceKES,
    grossInterestKES,
    withholdingTaxKES,
    netInterestKES,
    effectiveNetAnnualRate,
  };
}

export function isRecordStale(isoDate?: string | null, maxAgeHours = 72): boolean {
  if (!isoDate) return true;
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return true;
  return Date.now() - parsed > maxAgeHours * 60 * 60 * 1000;
}

/**
 * Returns the two 0-indexed calendar months (0 = Jan .. 11 = Dec) in which a Kenyan
 * semi-annual CBK bond pays coupon interest, derived from its maturity month.
 */
export function getSemiAnnualCouponMonths(maturityIsoDate: string): [number, number] {
  const d = new Date(maturityIsoDate);
  if (Number.isNaN(d.getTime())) return [0, 6];
  const m1 = d.getUTCMonth();
  const m2 = (m1 + 6) % 12;
  return m1 < m2 ? [m1, m2] : [m2, m1];
}
