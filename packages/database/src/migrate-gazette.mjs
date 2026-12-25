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
  await sql`CREATE TABLE IF NOT EXISTS gazette_notices (
    id varchar(64) PRIMARY KEY,
    notice_number varchar(64) NOT NULL,
    issue_ref varchar(128) NOT NULL,
    category varchar(48) NOT NULL,
    county varchar(64) NOT NULL DEFAULT 'Kenya',
    title varchar(255) NOT NULL,
    summary text NOT NULL,
    amount_kes bigint,
    source_url text NOT NULL,
    published_at timestamptz NOT NULL,
    scraped_at timestamptz NOT NULL DEFAULT now()
  )`;

  await sql`CREATE UNIQUE INDEX IF NOT EXISTS gazette_notices_number_issue_uidx
    ON gazette_notices (notice_number, issue_ref)`;

  await sql`CREATE INDEX IF NOT EXISTS gazette_notices_published_at_idx
    ON gazette_notices (published_at DESC)`;

  await sql`CREATE INDEX IF NOT EXISTS gazette_notices_category_idx
    ON gazette_notices (category)`;

  const tables = await sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'gazette_notices'`;
  console.log('Gazette migration verified:', tables.map((t) => t.table_name).join(', '));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
