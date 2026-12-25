import { neon } from '@neondatabase/serverless';
import fs from 'node:fs';
import path from 'node:path';

// Load packages/database/.env if DATABASE_URL isn't already set
if (!process.env.DATABASE_URL) {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (match) {
        process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
      }
    }
  }
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

async function run() {
  await sql`CREATE TABLE IF NOT EXISTS bonds (
    id varchar(64) PRIMARY KEY,
    issue_number varchar(64) NOT NULL UNIQUE,
    bond_type varchar(16) NOT NULL,
    coupon_rate numeric NOT NULL,
    issue_date timestamptz NOT NULL,
    maturity_date timestamptz NOT NULL,
    tenor_years numeric NOT NULL,
    is_tax_exempt boolean NOT NULL DEFAULT false,
    withholding_tax_percent numeric NOT NULL DEFAULT '15',
    is_active boolean NOT NULL DEFAULT true,
    clean_price numeric,
    dirty_price numeric,
    yield_to_maturity numeric,
    tax_equivalent_yield numeric,
    modified_duration numeric,
    convexity numeric,
    last_traded_date timestamptz,
    volume_traded_kes bigint,
    source_title varchar(255),
    source_url text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`ALTER TABLE bonds ADD COLUMN IF NOT EXISTS withholding_tax_percent numeric NOT NULL DEFAULT '15'`;
  await sql`ALTER TABLE bonds ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true`;
  await sql`ALTER TABLE bonds ADD COLUMN IF NOT EXISTS source_title varchar(255)`;

  await sql`CREATE TABLE IF NOT EXISTS tbill_auctions (
    id varchar(64) PRIMARY KEY,
    issue_number varchar(64) NOT NULL UNIQUE,
    tenor_days integer NOT NULL,
    auction_date timestamptz NOT NULL,
    value_date timestamptz NOT NULL,
    maturity_date timestamptz NOT NULL,
    weighted_average_rate numeric NOT NULL,
    withholding_tax_percent numeric NOT NULL DEFAULT '15',
    net_rate numeric NOT NULL,
    amount_offered_kes bigint,
    bids_received_kes bigint,
    amount_accepted_kes bigint,
    source_title varchar(255),
    source_url text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;

  await sql`CREATE TABLE IF NOT EXISTS mmf_rates (
    id varchar(64) PRIMARY KEY,
    fund_slug varchar(64) NOT NULL,
    fund_name varchar(128) NOT NULL,
    manager_name varchar(128) NOT NULL,
    daily_rate numeric NOT NULL,
    effective_annual_rate numeric NOT NULL,
    withholding_tax_percent numeric NOT NULL DEFAULT '15',
    net_effective_rate numeric NOT NULL,
    min_investment_kes integer,
    management_fee_percent numeric,
    aum_kes bigint,
    currency varchar(8) NOT NULL DEFAULT 'KES',
    rate_date timestamptz NOT NULL,
    source_title varchar(255),
    source_url text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`ALTER TABLE mmf_rates ADD COLUMN IF NOT EXISTS min_investment_kes integer`;
  await sql`ALTER TABLE mmf_rates ADD COLUMN IF NOT EXISTS management_fee_percent numeric`;
  await sql`ALTER TABLE mmf_rates ADD COLUMN IF NOT EXISTS source_title varchar(255)`;

  await sql`CREATE TABLE IF NOT EXISTS corporate_actions (
    id varchar(64) PRIMARY KEY,
    ticker varchar(16) NOT NULL,
    company_name varchar(128) NOT NULL,
    action_type varchar(32) NOT NULL,
    amount_per_share numeric NOT NULL,
    currency varchar(8) NOT NULL DEFAULT 'KES',
    announcement_date timestamptz,
    last_day_to_register timestamptz,
    book_closure_date timestamptz NOT NULL,
    payment_date timestamptz,
    withholding_tax_percent numeric NOT NULL DEFAULT '5',
    non_resident_wht_percent numeric NOT NULL DEFAULT '15',
    net_payout_per_share numeric,
    source_title varchar(255),
    source_url text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`ALTER TABLE corporate_actions ADD COLUMN IF NOT EXISTS non_resident_wht_percent numeric NOT NULL DEFAULT '15'`;
  await sql`ALTER TABLE corporate_actions ADD COLUMN IF NOT EXISTS source_title varchar(255)`;

  await sql`CREATE TABLE IF NOT EXISTS macro_benchmarks (
    id varchar(64) PRIMARY KEY,
    record_date timestamptz NOT NULL UNIQUE,
    cbk_rate numeric,
    interbank_rate numeric,
    inflation_rate numeric,
    tbill_91d numeric,
    tbill_182d numeric,
    tbill_364d numeric,
    usd_kes_rate numeric,
    source_title varchar(255),
    source_url text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`ALTER TABLE macro_benchmarks ADD COLUMN IF NOT EXISTS source_title varchar(255)`;
  await sql`ALTER TABLE macro_benchmarks ADD COLUMN IF NOT EXISTS source_url text`;

  await sql`CREATE TABLE IF NOT EXISTS ingestion_runs (
    id varchar(64) PRIMARY KEY,
    pipeline varchar(64) NOT NULL,
    status varchar(16) NOT NULL,
    records_upserted integer NOT NULL DEFAULT 0,
    source_url text,
    notes text,
    ran_at timestamptz NOT NULL DEFAULT now()
  )`;

  await sql`CREATE TABLE IF NOT EXISTS alert_subscriptions (
    id varchar(64) PRIMARY KEY,
    email varchar(255) NOT NULL UNIQUE,
    investor_type varchar(32) NOT NULL DEFAULT 'RETAIL',
    notify_ifb_auctions boolean NOT NULL DEFAULT true,
    notify_tbill_weekly boolean NOT NULL DEFAULT true,
    notify_mmf_changes boolean NOT NULL DEFAULT true,
    notify_nse_dividends boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;

  const tables = await sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`;
  console.log('Neon tables verified:', tables.map((t) => t.table_name).join(', '));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
