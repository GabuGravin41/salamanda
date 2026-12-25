import { pgTable, varchar, text, bigint, integer, timestamp, jsonb, numeric, boolean, uniqueIndex } from 'drizzle-orm/pg-core';

// ─── LEGACY ASSET & CORRIDOR REGISTRY ─────────────────────────────────────────

export const assets = pgTable('assets', {
  id: varchar('id', { length: 64 }).primaryKey(),
  slug: varchar('slug', { length: 128 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  legalName: varchar('legal_name', { length: 255 }),
  assetClass: varchar('asset_class', { length: 64 }).notNull(),
  sector: varchar('sector', { length: 64 }).notNull(),
  subsector: varchar('subsector', { length: 128 }).notNull(),
  status: varchar('status', { length: 32 }).notNull(),
  county: varchar('county', { length: 64 }).notNull(),
  headquarters: varchar('headquarters', { length: 128 }),
  establishedYear: integer('established_year').notNull(),
  defunctYear: integer('defunct_year'),
  currentValuationKES: bigint('current_valuation_kes', { mode: 'number' }),
  peakValuationKES: bigint('peak_valuation_kes', { mode: 'number' }),
  debtExposureKES: bigint('debt_exposure_kes', { mode: 'number' }),
  summary: text('summary').notNull(),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const autopsies = pgTable('autopsies', {
  id: varchar('id', { length: 64 }).primaryKey(),
  assetId: varchar('asset_id', { length: 64 }).notNull().references(() => assets.id, { onDelete: 'cascade' }),
  primaryCause: varchar('primary_cause', { length: 64 }).notNull(),
  contributingFactors: jsonb('contributing_factors').notNull(),
  peakValuationKES: bigint('peak_valuation_kes', { mode: 'number' }),
  debtAtCollapseKES: bigint('debt_at_collapse_kes', { mode: 'number' }),
  jobsImpacted: integer('jobs_impacted'),
  executiveSummary: text('executive_summary').notNull(),
  forensicAnalysis: text('forensic_analysis').notNull(),
  hindrancesAndObstacles: jsonb('hindrances_and_obstacles').notNull(),
  revitalizationFeasibility: varchar('revitalization_feasibility', { length: 32 }).notNull(),
  revitalizationNarrative: text('revitalization_narrative'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const timelineEvents = pgTable('timeline_events', {
  id: varchar('id', { length: 64 }).primaryKey(),
  assetId: varchar('asset_id', { length: 64 }).notNull().references(() => assets.id, { onDelete: 'cascade' }),
  eventDate: varchar('event_date', { length: 32 }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  summary: text('summary').notNull(),
  impact: varchar('impact', { length: 32 }).notNull(),
  citationId: varchar('citation_id', { length: 64 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const valuationHistory = pgTable('valuation_history', {
  id: varchar('id', { length: 64 }).primaryKey(),
  assetId: varchar('asset_id', { length: 64 }).notNull().references(() => assets.id, { onDelete: 'cascade' }),
  recordDate: varchar('record_date', { length: 32 }).notNull(),
  valueKES: bigint('value_kes', { mode: 'number' }).notNull(),
  metricType: varchar('metric_type', { length: 64 }).notNull(),
  citationTitle: text('citation_title'),
  citationUrl: text('citation_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const citations = pgTable('citations', {
  id: varchar('id', { length: 64 }).primaryKey(),
  targetType: varchar('target_type', { length: 32 }).notNull(),
  targetId: varchar('target_id', { length: 64 }).notNull(),
  title: text('title').notNull(),
  publisher: varchar('publisher', { length: 128 }).notNull(),
  publicationDate: varchar('publication_date', { length: 32 }).notNull(),
  url: text('url').notNull(),
  tier: varchar('tier', { length: 64 }).notNull(),
  referenceNumber: varchar('reference_number', { length: 128 }),
  keyExcerpt: text('key_excerpt').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// ─── CAPITAL MARKETS & YIELD TERMINAL TABLES ──────────────────────────────────

export const bonds = pgTable('bonds', {
  id: varchar('id', { length: 64 }).primaryKey(),
  issueNumber: varchar('issue_number', { length: 64 }).notNull().unique(), // e.g. FXD1/2023/5Yr, IFB1/2024/17Yr
  bondType: varchar('bond_type', { length: 16 }).notNull(), // 'FXD' | 'IFB' | 'TBILL'
  couponRate: numeric('coupon_rate').notNull(), // e.g. 15.5
  issueDate: timestamp('issue_date', { withTimezone: true }).notNull(),
  maturityDate: timestamp('maturity_date', { withTimezone: true }).notNull(),
  tenorYears: numeric('tenor_years').notNull(),
  isTaxExempt: boolean('is_tax_exempt').default(false).notNull(), // True for IFBs
  withholdingTaxPercent: numeric('withholding_tax_percent').default('15').notNull(), // 0% IFB, 10% >=10yr FXD, 15% <10yr FXD
  isActive: boolean('is_active').default(true).notNull(),
  cleanPrice: numeric('clean_price'),
  dirtyPrice: numeric('dirty_price'),
  yieldToMaturity: numeric('yield_to_maturity'),
  taxEquivalentYield: numeric('tax_equivalent_yield'), // Normalized to 15% WHT taxable equivalent
  modifiedDuration: numeric('modified_duration'),
  convexity: numeric('convexity'),
  lastTradedDate: timestamp('last_traded_date', { withTimezone: true }),
  volumeTradedKES: bigint('volume_traded_kes', { mode: 'number' }),
  sourceTitle: varchar('source_title', { length: 255 }),
  sourceUrl: text('source_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tbillAuctions = pgTable('tbill_auctions', {
  id: varchar('id', { length: 64 }).primaryKey(),
  issueNumber: varchar('issue_number', { length: 64 }).notNull().unique(), // e.g. 2605/091
  tenorDays: integer('tenor_days').notNull(), // 91 | 182 | 364
  auctionDate: timestamp('auction_date', { withTimezone: true }).notNull(),
  valueDate: timestamp('value_date', { withTimezone: true }).notNull(),
  maturityDate: timestamp('maturity_date', { withTimezone: true }).notNull(),
  weightedAverageRate: numeric('weighted_average_rate').notNull(), // Gross annual %
  withholdingTaxPercent: numeric('withholding_tax_percent').default('15').notNull(),
  netRate: numeric('net_rate').notNull(), // After 15% WHT
  amountOfferedKES: bigint('amount_offered_kes', { mode: 'number' }),
  bidsReceivedKES: bigint('bids_received_kes', { mode: 'number' }),
  amountAcceptedKES: bigint('amount_accepted_kes', { mode: 'number' }),
  sourceTitle: varchar('source_title', { length: 255 }),
  sourceUrl: text('source_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const mmfRates = pgTable('mmf_rates', {
  id: varchar('id', { length: 64 }).primaryKey(),
  fundSlug: varchar('fund_slug', { length: 64 }).notNull(),
  fundName: varchar('fund_name', { length: 128 }).notNull(), // e.g. "Sanlam Money Market Fund"
  managerName: varchar('manager_name', { length: 128 }).notNull(), // e.g. "Sanlam Investments East Africa"
  dailyRate: numeric('daily_rate').notNull(), // e.g. 14.25
  effectiveAnnualRate: numeric('effective_annual_rate').notNull(), // e.g. 15.31
  withholdingTaxPercent: numeric('withholding_tax_percent').default('15').notNull(),
  netEffectiveRate: numeric('net_effective_rate').notNull(), // e.g. 13.01
  minInvestmentKES: integer('min_investment_kes'),
  managementFeePercent: numeric('management_fee_percent'),
  assetUnderManagementKES: bigint('aum_kes', { mode: 'number' }),
  currency: varchar('currency', { length: 8 }).default('KES').notNull(),
  rateDate: timestamp('rate_date', { withTimezone: true }).notNull(),
  sourceTitle: varchar('source_title', { length: 255 }),
  sourceUrl: text('source_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const corporateActions = pgTable('corporate_actions', {
  id: varchar('id', { length: 64 }).primaryKey(),
  ticker: varchar('ticker', { length: 16 }).notNull(), // e.g. 'SCOM', 'EQTY', 'KCB'
  companyName: varchar('company_name', { length: 128 }).notNull(),
  actionType: varchar('action_type', { length: 32 }).notNull(), // 'DIVIDEND' | 'SPECIAL_DIVIDEND' | 'BONUS' | 'SPLIT' | 'RIGHTS'
  amountPerShare: numeric('amount_per_share').notNull(),
  currency: varchar('currency', { length: 8 }).default('KES').notNull(),
  announcementDate: timestamp('announcement_date', { withTimezone: true }),
  lastDayToRegister: timestamp('last_day_to_register', { withTimezone: true }), // Cum-dividend date
  bookClosureDate: timestamp('book_closure_date', { withTimezone: true }).notNull(),
  paymentDate: timestamp('payment_date', { withTimezone: true }),
  withholdingTaxPercent: numeric('withholding_tax_percent').default('5').notNull(), // 5% for Kenyan/EAC residents
  nonResidentWhtPercent: numeric('non_resident_wht_percent').default('15').notNull(), // 15% for non-residents
  netPayoutPerShare: numeric('net_payout_per_share'),
  sourceTitle: varchar('source_title', { length: 255 }),
  sourceUrl: text('source_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const macroBenchmarks = pgTable('macro_benchmarks', {
  id: varchar('id', { length: 64 }).primaryKey(),
  recordDate: timestamp('record_date', { withTimezone: true }).notNull().unique(),
  cbkCentralBankRate: numeric('cbk_rate'), // e.g. 10.75
  interbankRate: numeric('interbank_rate'),
  inflationRate: numeric('inflation_rate'),
  tbill91Day: numeric('tbill_91d'),
  tbill182Day: numeric('tbill_182d'),
  tbill364Day: numeric('tbill_364d'),
  usdKesRate: numeric('usd_kes_rate'),
  sourceTitle: varchar('source_title', { length: 255 }),
  sourceUrl: text('source_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const ingestionRuns = pgTable('ingestion_runs', {
  id: varchar('id', { length: 64 }).primaryKey(),
  pipeline: varchar('pipeline', { length: 64 }).notNull(), // 'cbk_bonds' | 'cbk_tbills_macro' | 'mmf_rates' | 'nse_dividends' | 'admin_ingest'
  status: varchar('status', { length: 16 }).notNull(), // 'SUCCESS' | 'PARTIAL' | 'FAILED'
  recordsUpserted: integer('records_upserted').default(0).notNull(),
  sourceUrl: text('source_url'),
  notes: text('notes'),
  ranAt: timestamp('ran_at', { withTimezone: true }).defaultNow().notNull(),
});

export const alertSubscriptions = pgTable('alert_subscriptions', {
  id: varchar('id', { length: 64 }).primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  investorType: varchar('investor_type', { length: 32 }).default('RETAIL').notNull(), // 'RETAIL' | 'IFA' | 'DIASPORA' | 'SACCO_CHAMA'
  notifyIfbAuctions: boolean('notify_ifb_auctions').default(true).notNull(),
  notifyTbillWeekly: boolean('notify_tbill_weekly').default(true).notNull(),
  notifyMmfChanges: boolean('notify_mmf_changes').default(true).notNull(),
  notifyNseDividends: boolean('notify_nse_dividends').default(false).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ─── KENYA GAZETTE COMMERCIAL NOTICES ─────────────────────────────────────────

export const gazetteNotices = pgTable(
  'gazette_notices',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    noticeNumber: varchar('notice_number', { length: 64 }).notNull(),
    issueRef: varchar('issue_ref', { length: 128 }).notNull(),
    category: varchar('category', { length: 48 }).notNull(), // 'Auction' | 'Winding-Up' | 'Receivership' | 'Charge Discharge' | 'Estate' | 'Appointment'
    county: varchar('county', { length: 64 }).default('Kenya').notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    summary: text('summary').notNull(),
    amountKes: bigint('amount_kes', { mode: 'number' }),
    sourceUrl: text('source_url').notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }).notNull(),
    scrapedAt: timestamp('scraped_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    noticeIssueUnique: uniqueIndex('gazette_notices_number_issue_uidx').on(
      table.noticeNumber,
      table.issueRef
    ),
  })
);
