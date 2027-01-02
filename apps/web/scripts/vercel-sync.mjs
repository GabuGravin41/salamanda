#!/usr/bin/env node
/**
 * Salamanda Capital — Build-Time Market Data Sync (Vercel)
 *
 * Self-contained ESM script invoked after `next build` on Vercel deployments.
 * Fetches live Kenyan MMF yields (Vasili Africa) and CBK Key Rates / T-Bills
 * and upserts them directly into Neon Postgres.
 *
 * Modes:
 *   - Default (build): runs ONLY when VERCEL=1 and DATABASE_URL / NEON_DATABASE_URL is set.
 *   - --dry-run:       fetches & parses live feeds without touching the database.
 *   - --force:         runs DB sync even outside Vercel if DATABASE_URL / NEON_DATABASE_URL is set.
 *
 * Upstream network errors are caught and logged as warnings so deployments never fail
 * due to a temporarily slow or unavailable third-party site.
 */

import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';

const MMF_SOURCE_URL = 'https://vasiliafrica.com/money-market-funds-in-kenya/';
const CBK_HOME_URL = 'https://www.centralbank.go.ke/';
const CBK_TBILLS_URL = 'https://www.centralbank.go.ke/bills-bonds/treasury-bills/';

const FETCH_TIMEOUT_MS = 20_000;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const DEFAULT_FETCH_HEADERS = {
  'User-Agent': USER_AGENT,
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

const NAMED_HTML_ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  ndash: '–',
  mdash: '—',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  hellip: '…',
};

function decodeHtmlEntities(input) {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
    })
    .replace(/&([a-z]+);/gi, (match, name) => {
      const replacement = NAMED_HTML_ENTITIES[name.toLowerCase()];
      return replacement !== undefined ? replacement : match;
    });
}

function cleanHtmlText(fragment) {
  const withoutTags = fragment
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(withoutTags)
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeManagerName(raw) {
  const cleaned = raw
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const lower = cleaned.toLowerCase();
  if (
    lower === 'icea asset lion asset management limited' ||
    lower === 'icea lion' ||
    lower === 'icea lion asset management' ||
    lower === 'icea lion asset management limited'
  ) {
    return 'ICEA LION Asset Management';
  }
  if (lower === 'faulu microfinance bank') {
    return 'Faulu Microfinance Bank';
  }
  if (lower === 'mayfair asset managers') {
    return 'Mayfair Asset Managers';
  }
  if (lower === 'absa bank' || lower === 'absa bank kenya') {
    return 'Absa Bank Kenya';
  }
  return cleaned;
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function parseFloatSafe(text) {
  const cleaned = (text || '').replace(/[^0-9.\-]/g, '');
  if (!cleaned) return null;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function getTodayUtcMidnight() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
}

function addDaysUtc(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function parseCbkDate(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return null;

  let match = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(trimmed);
  if (match) {
    const day = Number.parseInt(match[1], 10);
    const month = Number.parseInt(match[2], 10);
    const year = Number.parseInt(match[3], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const dt = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
      if (dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day) {
        return dt;
      }
    }
    return null;
  }

  match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (match) {
    const year = Number.parseInt(match[1], 10);
    const month = Number.parseInt(match[2], 10);
    const day = Number.parseInt(match[3], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const dt = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
      if (dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day) {
        return dt;
      }
    }
  }

  return null;
}

function formatYyyymmddUtc(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function extractTables(html) {
  return html.match(/<table\b[\s\S]*?<\/table>/gi) ?? [];
}

function extractRows(tableHtml) {
  return tableHtml.match(/<tr\b[\s\S]*?<\/tr>/gi) ?? [];
}

function extractCells(rowHtml, includeHeaders) {
  const regex = includeHeaders
    ? /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi
    : /<td\b[^>]*>([\s\S]*?)<\/td>/gi;
  const cells = [];
  let match;
  while ((match = regex.exec(rowHtml)) !== null) {
    cells.push(cleanHtmlText(match[1]));
  }
  return cells;
}

async function fetchHtml(url) {
  const response = await fetch(url, {
    headers: DEFAULT_FETCH_HEADERS,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText || ''}`.trim());
  }
  return response.text();
}

function parseMmfHtml(html, rateDate) {
  const tables = extractTables(html);
  if (tables.length === 0) {
    throw new Error('No MMF tables found in upstream HTML.');
  }

  const rows = extractRows(tables[0]);
  const deduped = new Map();

  for (const rowHtml of rows.slice(1)) {
    const cols = extractCells(rowHtml, false);
    if (cols.length < 3) continue;

    const managerName = normalizeManagerName(cols[0]);
    const fundName = cols[1].replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    const ear = parseFloatSafe(cols[2]);

    if (!managerName || !fundName || ear === null) continue;
    if (managerName.toLowerCase().includes('cumulative')) continue;
    if (ear < 1.0 || ear > 30.0) continue;

    const fundSlug = slugify(fundName);
    if (!fundSlug) continue;

    const record = {
      fundSlug,
      fundName,
      managerName,
      dailyRate: roundTo(ear / 365, 4),
      effectiveAnnualRate: roundTo(ear, 2),
      withholdingTaxPercent: 15,
      netEffectiveRate: roundTo(ear * 0.85, 2),
      currency: 'KES',
      rateDate,
      sourceTitle: 'Vasili Africa — Kenyan MMF Daily Yields',
      sourceUrl: MMF_SOURCE_URL,
    };

    const existing = deduped.get(fundSlug);
    if (!existing || record.effectiveAnnualRate > existing.effectiveAnnualRate) {
      deduped.set(fundSlug, record);
    }
  }

  const records = Array.from(deduped.values()).sort(
    (a, b) => b.effectiveAnnualRate - a.effectiveAnnualRate
  );

  if (records.length === 0) {
    throw new Error('MMF table parsed 0 valid KES fund records.');
  }

  return records;
}

function parseCbkHomeMacroHtml(html, recordDate) {
  const macro = {
    recordDate,
    cbkRate: null,
    interbankRate: null,
    inflationRate: null,
    tbill91Day: null,
    tbill182Day: null,
    tbill364Day: null,
    usdKesRate: null,
    tbill91DayDate: null,
    sourceTitle: 'Central Bank of Kenya — Daily Market & Key Rates',
    sourceUrl: CBK_HOME_URL,
  };

  for (const tableHtml of extractTables(html)) {
    for (const rowHtml of extractRows(tableHtml)) {
      const cells = extractCells(rowHtml, true);
      if (cells.length < 2) continue;

      const label = cells[0].toLowerCase();
      const value = parseFloatSafe(cells[1]);
      if (value === null) continue;

      if (label.includes('central bank rate')) {
        macro.cbkRate = value;
      } else if (label.includes('kesonia') || label.includes('interbank')) {
        macro.interbankRate = value;
      } else if (label.includes('inflation rate')) {
        macro.inflationRate = value;
      } else if (label.includes('91-day t-bill')) {
        macro.tbill91Day = value;
        if (cells.length >= 3) {
          macro.tbill91DayDate = parseCbkDate(cells[2]);
        }
      } else if (label.includes('182-day t-bill')) {
        macro.tbill182Day = value;
      } else if (label.includes('364-day t-bill')) {
        macro.tbill364Day = value;
      } else if (label.includes('us dollar')) {
        macro.usdKesRate = value;
      }
    }
  }

  return macro;
}

function hasAnyMacroRate(macro) {
  return (
    macro.cbkRate !== null ||
    macro.interbankRate !== null ||
    macro.inflationRate !== null ||
    macro.tbill91Day !== null ||
    macro.tbill182Day !== null ||
    macro.tbill364Day !== null ||
    macro.usdKesRate !== null
  );
}

function parseCbkTbillsHtml(html, macro) {
  const byIssue = new Map();

  for (const tableHtml of extractTables(html)) {
    const rows = extractRows(tableHtml);
    if (rows.length < 2) continue;

    const headerText = extractCells(rows[0], true).join(' ').toLowerCase();
    if (!headerText.includes('weighted average rate') || !headerText.includes('tenor')) {
      continue;
    }

    for (const rowHtml of rows.slice(1)) {
      const cols = extractCells(rowHtml, false);
      if (cols.length < 4) continue;

      const issueDate = parseCbkDate(cols[0]);
      const issueNo = cols[1].trim();
      const tenorRaw = Math.trunc(parseFloatSafe(cols[2]) ?? 0);
      const rate = parseFloatSafe(cols[3]);

      if (!issueDate || !issueNo || rate === null) continue;
      if (tenorRaw !== 91 && tenorRaw !== 182 && tenorRaw !== 364) continue;
      if (rate < 1.0 || rate > 30.0) continue;

      const issueNumber = `${issueNo}/${String(tenorRaw).padStart(3, '0')}`;
      byIssue.set(issueNumber, {
        issueNumber,
        tenorDays: tenorRaw,
        auctionDate: issueDate,
        valueDate: issueDate,
        maturityDate: addDaysUtc(issueDate, tenorRaw),
        weightedAverageRate: roundTo(rate, 3),
        withholdingTaxPercent: 15,
        netRate: roundTo(rate * 0.85, 2),
        sourceTitle: 'CBK Treasury Bills Historical Results',
        sourceUrl: CBK_TBILLS_URL,
      });
    }
  }

  if (macro?.tbill91Day !== null && macro?.tbill91Day !== undefined && macro.tbill91DayDate) {
    const dt = macro.tbill91DayDate;
    const issueNumber = `CBK-${formatYyyymmddUtc(dt)}/091`;
    if (!byIssue.has(issueNumber)) {
      byIssue.set(issueNumber, {
        issueNumber,
        tenorDays: 91,
        auctionDate: dt,
        valueDate: dt,
        maturityDate: addDaysUtc(dt, 91),
        weightedAverageRate: roundTo(macro.tbill91Day, 3),
        withholdingTaxPercent: 15,
        netRate: roundTo(macro.tbill91Day * 0.85, 2),
        sourceTitle: 'CBK Key Rates — Latest 91-Day T-Bill',
        sourceUrl: CBK_HOME_URL,
      });
    }
  }

  return Array.from(byIssue.values())
    .sort((a, b) => b.auctionDate.getTime() - a.auctionDate.getTime())
    .slice(0, 24);
}

async function logIngestionRun(sql, pipeline, status, recordsUpserted, sourceUrl, notes) {
  try {
    await sql`
      INSERT INTO ingestion_runs (id, pipeline, status, records_upserted, source_url, notes, ran_at)
      VALUES (
        ${crypto.randomUUID()},
        ${pipeline},
        ${status},
        ${recordsUpserted},
        ${sourceUrl},
        ${notes.slice(0, 1000)},
        ${new Date().toISOString()}::timestamptz
      )
    `;
  } catch {
    // Non-fatal
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has('--dry-run');
  const force = args.has('--force');
  const isVercel = process.env.VERCEL === '1';

  const connectionString = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || '';
  const hasDb = Boolean(connectionString) && !connectionString.includes('placeholder');

  if (!dryRun) {
    if (!isVercel && !force) {
      console.log('[vercel-sync] Skipping build-time market sync (not running on Vercel; pass --force or --dry-run to test locally).');
      return;
    }
    if (!hasDb) {
      console.log('[vercel-sync] Skipping build-time market sync (DATABASE_URL / NEON_DATABASE_URL not configured).');
      return;
    }
  }

  const sql = dryRun ? null : neon(connectionString);
  const today = getTodayUtcMidnight();
  const todayIso = today.toISOString();

  const summary = {
    mode: dryRun ? 'dry-run' : 'live',
    rateDate: todayIso.slice(0, 10),
    mmfCount: 0,
    tbillCount: 0,
    macroSynced: false,
    errors: [],
    syncedAt: new Date().toISOString(),
  };

  // 1) Live Kenyan MMF Yields
  try {
    const html = await fetchHtml(MMF_SOURCE_URL);
    const records = parseMmfHtml(html, today);
    summary.mmfCount = records.length;

    if (dryRun) {
      console.log(
        `[vercel-sync] [dry-run] Parsed ${records.length} KES MMF funds (top: ${records[0].fundName} @ ${records[0].effectiveAnnualRate}% EAR / ${records[0].netEffectiveRate}% net).`
      );
      const sampleNormalized = records.filter((r) =>
        [
          'ICEA LION Asset Management',
          'Faulu Microfinance Bank',
          'Mayfair Asset Managers',
          'Absa Bank Kenya',
        ].includes(r.managerName)
      );
      if (sampleNormalized.length > 0) {
        console.log(
          '[vercel-sync] [dry-run] Normalized managers:',
          sampleNormalized.map((r) => `${r.managerName} (${r.fundName}: ${r.effectiveAnnualRate}%)`).join(', ')
        );
      }
    } else if (sql) {
      await sql.transaction((txn) => [
        txn`DELETE FROM mmf_rates WHERE rate_date = ${todayIso}::timestamptz AND currency = 'KES'`,
        ...records.map(
          (r) => txn`
            INSERT INTO mmf_rates (
              id, fund_slug, fund_name, manager_name, daily_rate,
              effective_annual_rate, withholding_tax_percent, net_effective_rate,
              currency, rate_date, source_title, source_url
            ) VALUES (
              ${crypto.randomUUID()},
              ${r.fundSlug},
              ${r.fundName},
              ${r.managerName},
              ${r.dailyRate},
              ${r.effectiveAnnualRate},
              ${r.withholdingTaxPercent},
              ${r.netEffectiveRate},
              ${r.currency},
              ${r.rateDate.toISOString()}::timestamptz,
              ${r.sourceTitle},
              ${r.sourceUrl}
            )
          `
        ),
      ]);

      await logIngestionRun(
        sql,
        'mmf_rates',
        'SUCCESS',
        records.length,
        MMF_SOURCE_URL,
        `Build-time synced ${records.length} live KES MMF rates (top EAR: ${records[0].effectiveAnnualRate}%).`
      );
      console.log(`[vercel-sync] Synced ${records.length} KES MMF funds into Neon Postgres.`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    summary.errors.push(`mmf_rates: ${message}`);
    console.warn(`[vercel-sync] Warning: MMF sync failed (${message})`);
    if (sql) {
      await logIngestionRun(sql, 'mmf_rates', 'FAILED', 0, MMF_SOURCE_URL, message);
    }
  }

  // 2) Live CBK Key Rates & Treasury Bills
  let parsedMacro = null;
  let cbkHomeError = null;
  let cbkTbillsError = null;

  try {
    const homeHtml = await fetchHtml(CBK_HOME_URL);
    const candidate = parseCbkHomeMacroHtml(homeHtml, today);
    if (hasAnyMacroRate(candidate)) {
      parsedMacro = candidate;
      summary.macroSynced = true;

      if (dryRun) {
        console.log(
          `[vercel-sync] [dry-run] Parsed CBK Macro: CBR=${candidate.cbkRate}, KESONIA=${candidate.interbankRate}, Inflation=${candidate.inflationRate}, 91D=${candidate.tbill91Day}, USD/KES=${candidate.usdKesRate}`
        );
      } else if (sql) {
        await sql`
          INSERT INTO macro_benchmarks (
            id, record_date, cbk_rate, interbank_rate, inflation_rate,
            tbill_91d, tbill_182d, tbill_364d, usd_kes_rate, source_title, source_url
          ) VALUES (
            ${crypto.randomUUID()},
            ${candidate.recordDate.toISOString()}::timestamptz,
            ${candidate.cbkRate},
            ${candidate.interbankRate},
            ${candidate.inflationRate},
            ${candidate.tbill91Day},
            ${candidate.tbill182Day},
            ${candidate.tbill364Day},
            ${candidate.usdKesRate},
            ${candidate.sourceTitle},
            ${candidate.sourceUrl}
          )
          ON CONFLICT (record_date) DO UPDATE SET
            cbk_rate = COALESCE(EXCLUDED.cbk_rate, macro_benchmarks.cbk_rate),
            interbank_rate = COALESCE(EXCLUDED.interbank_rate, macro_benchmarks.interbank_rate),
            inflation_rate = COALESCE(EXCLUDED.inflation_rate, macro_benchmarks.inflation_rate),
            tbill_91d = COALESCE(EXCLUDED.tbill_91d, macro_benchmarks.tbill_91d),
            tbill_182d = COALESCE(EXCLUDED.tbill_182d, macro_benchmarks.tbill_182d),
            tbill_364d = COALESCE(EXCLUDED.tbill_364d, macro_benchmarks.tbill_364d),
            usd_kes_rate = COALESCE(EXCLUDED.usd_kes_rate, macro_benchmarks.usd_kes_rate),
            source_title = EXCLUDED.source_title,
            source_url = EXCLUDED.source_url
        `;
      }
    } else {
      cbkHomeError = 'No CBK macro key rates parsed from homepage HTML.';
      summary.errors.push(`cbk_macro: ${cbkHomeError}`);
      console.warn(`[vercel-sync] Warning: ${cbkHomeError}`);
    }
  } catch (err) {
    cbkHomeError = err instanceof Error ? err.message : String(err);
    summary.errors.push(`cbk_macro: ${cbkHomeError}`);
    console.warn(`[vercel-sync] Warning: CBK macro fetch failed (${cbkHomeError})`);
  }

  try {
    let tbills = [];
    try {
      const tbillsHtml = await fetchHtml(CBK_TBILLS_URL);
      tbills = parseCbkTbillsHtml(tbillsHtml, parsedMacro);
    } catch (err) {
      cbkTbillsError = err instanceof Error ? err.message : String(err);
      tbills = parseCbkTbillsHtml('', parsedMacro);
      if (tbills.length === 0) {
        summary.errors.push(`cbk_tbills: ${cbkTbillsError}`);
        console.warn(`[vercel-sync] Warning: CBK T-Bills fetch failed (${cbkTbillsError})`);
      }
    }

    if (tbills.length > 0) {
      summary.tbillCount = tbills.length;
      if (dryRun) {
        console.log(
          `[vercel-sync] [dry-run] Parsed ${tbills.length} CBK T-Bill auctions (latest: ${tbills[0].issueNumber} @ ${tbills[0].weightedAverageRate}%).`
        );
      } else if (sql) {
        await sql.transaction((txn) =>
          tbills.map(
            (t) => txn`
              INSERT INTO tbill_auctions (
                id, issue_number, tenor_days, auction_date, value_date, maturity_date,
                weighted_average_rate, withholding_tax_percent, net_rate, source_title, source_url
              ) VALUES (
                ${crypto.randomUUID()},
                ${t.issueNumber},
                ${t.tenorDays},
                ${t.auctionDate.toISOString()}::timestamptz,
                ${t.valueDate.toISOString()}::timestamptz,
                ${t.maturityDate.toISOString()}::timestamptz,
                ${t.weightedAverageRate},
                ${t.withholdingTaxPercent},
                ${t.netRate},
                ${t.sourceTitle},
                ${t.sourceUrl}
              )
              ON CONFLICT (issue_number) DO UPDATE SET
                weighted_average_rate = EXCLUDED.weighted_average_rate,
                net_rate = EXCLUDED.net_rate,
                source_title = EXCLUDED.source_title,
                source_url = EXCLUDED.source_url,
                updated_at = NOW()
            `
          )
        );
      }
    } else if (!cbkTbillsError) {
      cbkTbillsError = 'No CBK T-Bill auction records parsed from upstream HTML.';
      summary.errors.push(`cbk_tbills: ${cbkTbillsError}`);
      console.warn(`[vercel-sync] Warning: ${cbkTbillsError}`);
    }
  } catch (err) {
    cbkTbillsError = err instanceof Error ? err.message : String(err);
    summary.errors.push(`cbk_tbills: ${cbkTbillsError}`);
    console.warn(`[vercel-sync] Warning: CBK T-Bills sync failed (${cbkTbillsError})`);
  }

  if (!dryRun && sql) {
    const cbkUpserted = (summary.macroSynced ? 1 : 0) + summary.tbillCount;
    if (cbkUpserted > 0) {
      const status = cbkHomeError || cbkTbillsError ? 'PARTIAL' : 'SUCCESS';
      await logIngestionRun(
        sql,
        'cbk_tbills_macro',
        status,
        cbkUpserted,
        CBK_HOME_URL,
        `Build-time CBK sync: macroSynced=${summary.macroSynced}, tbills=${summary.tbillCount}`
      );
      console.log(`[vercel-sync] Synced CBK data (macroSynced=${summary.macroSynced}, tbills=${summary.tbillCount}).`);
    } else {
      const combinedError = [cbkHomeError, cbkTbillsError].filter(Boolean).join(' | ') || 'CBK feeds unavailable.';
      await logIngestionRun(sql, 'cbk_tbills_macro', 'FAILED', 0, CBK_HOME_URL, combinedError);
    }
  }

  summary.syncedAt = new Date().toISOString();
  console.log('[vercel-sync] Summary:', JSON.stringify(summary));
}

main().catch((err) => {
  // Never fail a Vercel production build because an upstream market website is slow or temporarily down.
  console.warn('[vercel-sync] Non-fatal build-time sync error:', err instanceof Error ? err.message : String(err));
  process.exit(0);
});
