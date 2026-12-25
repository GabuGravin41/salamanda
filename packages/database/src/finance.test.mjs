import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getKenyanBondWhtPercent,
  calculateNetYield,
  calculateTaxEquivalentYield,
  calculateDirtyPrice,
  calculateTBillReturn,
  getSemiAnnualCouponMonths,
} from '../dist/finance.js';

test('Kenyan statutory bond WHT rates (0% IFB, 10% >=10yr FXD, 15% <10yr FXD)', () => {
  assert.equal(getKenyanBondWhtPercent('IFB', 8.5), 0);
  assert.equal(getKenyanBondWhtPercent('IFB', 17), 0);
  assert.equal(getKenyanBondWhtPercent('FXD', 10), 10);
  assert.equal(getKenyanBondWhtPercent('FXD', 20), 10);
  assert.equal(getKenyanBondWhtPercent('FXD', 5), 15);
  assert.equal(getKenyanBondWhtPercent('TBILL', 1), 15);
});

test('Tax-Equivalent Yield normalization to 15% WHT baseline', () => {
  assert.equal(calculateTaxEquivalentYield(16.85, 0, 15), 19.82);
  assert.equal(calculateTaxEquivalentYield(16.0, 10, 15), 16.94);
  assert.equal(calculateTaxEquivalentYield(16.0, 15, 15), 16.0);
});

test('Net yield and Actual/365 dirty price calculation', () => {
  assert.equal(calculateNetYield(14.2, 15), 12.07);
  // Half coupon (9.0) accrued over 91.25 days = 4.5 added to clean price 100
  assert.equal(calculateDirtyPrice(100, 18.0, 91.25), 104.5);
});

test('CBK Treasury Bill return breakdown', () => {
  const res = calculateTBillReturn(1_000_000, 8.742, 91, 15);
  assert.ok(res.purchasePriceKES > 975_000 && res.purchasePriceKES < 985_000);
  assert.equal(res.netInterestKES, res.grossInterestKES - res.withholdingTaxKES);
  assert.equal(res.effectiveNetAnnualRate, 7.43);
});

test('Semi-annual coupon months derived from maturity date', () => {
  assert.deepEqual(getSemiAnnualCouponMonths('2032-08-09T00:00:00.000Z'), [1, 7]); // Feb & Aug
  assert.deepEqual(getSemiAnnualCouponMonths('2030-05-06T00:00:00.000Z'), [4, 10]); // May & Nov
  assert.deepEqual(getSemiAnnualCouponMonths('2035-01-15T00:00:00.000Z'), [0, 6]); // Jan & Jul
});
