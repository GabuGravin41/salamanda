import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import {
  db,
  bonds,
  tbillAuctions,
  mmfRates,
  corporateActions,
  macroBenchmarks,
  ingestionRuns,
  calculateNetYield,
  calculateTaxEquivalentYield,
  getKenyanBondWhtPercent,
} from '@salamanda/database';

export const dynamic = 'force-dynamic';

const MAX_BATCH_SIZE = 500;

function timingSafeTokenEquals(provided: string, expected: string): boolean {
  const providedHash = crypto.createHash('sha256').update(provided).digest();
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

/**
 * Protected ingestion endpoint for verified manual/CSV/script updates.
 * Requires `Authorization: Bearer <ADMIN_INGEST_TOKEN>` matching process.env.ADMIN_INGEST_TOKEN.
 */
export async function POST(req: NextRequest) {
  const expectedToken = process.env.ADMIN_INGEST_TOKEN;
  if (!expectedToken) {
    return NextResponse.json(
      { success: false, error: 'Ingestion service is not configured.' },
      { status: 503 }
    );
  }

  const authHeader = req.headers.get('authorization') || '';
  const providedToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!providedToken || !timingSafeTokenEquals(providedToken, expectedToken)) {
    return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
  }

  if (!db) {
    return NextResponse.json(
      { success: false, error: 'Database is not configured.' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const { type, records, sourceUrl, sourceTitle } = body as {
      type: 'bonds' | 'tbills' | 'mmf' | 'dividends' | 'macro';
      records: any[];
      sourceUrl?: string;
      sourceTitle?: string;
    };

    if (!type || !Array.isArray(records) || records.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Payload requires `type` and a non-empty `records` array.' },
        { status: 400 }
      );
    }

    if (records.length > MAX_BATCH_SIZE) {
      return NextResponse.json(
        {
          success: false,
          error: `Batch size exceeds the maximum limit of ${MAX_BATCH_SIZE} records.`,
        },
        { status: 400 }
      );
    }

    let upserted = 0;

    if (type === 'bonds') {
      for (const r of records) {
        const tenorYears = Number(r.tenorYears);
        const wht =
          r.withholdingTaxPercent !== undefined
            ? Number(r.withholdingTaxPercent)
            : getKenyanBondWhtPercent(r.bondType, tenorYears, Boolean(r.isTaxExempt));
        const ytm = r.yieldToMaturity !== undefined ? Number(r.yieldToMaturity) : null;
        const tey = ytm !== null ? calculateTaxEquivalentYield(ytm, wht, 15) : null;

        await db
          .insert(bonds)
          .values({
            id: crypto.randomUUID(),
            issueNumber: String(r.issueNumber).trim(),
            bondType: String(r.bondType).toUpperCase(),
            couponRate: String(r.couponRate),
            issueDate: new Date(r.issueDate),
            maturityDate: new Date(r.maturityDate),
            tenorYears: String(tenorYears),
            isTaxExempt: wht === 0,
            withholdingTaxPercent: String(wht),
            isActive: r.isActive ?? true,
            cleanPrice: r.cleanPrice !== undefined ? String(r.cleanPrice) : null,
            dirtyPrice: r.dirtyPrice !== undefined ? String(r.dirtyPrice) : null,
            yieldToMaturity: ytm !== null ? String(ytm) : null,
            taxEquivalentYield: tey !== null ? String(tey) : null,
            modifiedDuration: r.modifiedDuration !== undefined ? String(r.modifiedDuration) : null,
            convexity: r.convexity !== undefined ? String(r.convexity) : null,
            lastTradedDate: r.lastTradedDate ? new Date(r.lastTradedDate) : new Date(),
            volumeTradedKES: r.volumeTradedKES ?? null,
            sourceTitle: r.sourceTitle || sourceTitle || null,
            sourceUrl: r.sourceUrl || sourceUrl || null,
          })
          .onConflictDoUpdate({
            target: bonds.issueNumber,
            set: {
              cleanPrice: r.cleanPrice !== undefined ? String(r.cleanPrice) : null,
              dirtyPrice: r.dirtyPrice !== undefined ? String(r.dirtyPrice) : null,
              yieldToMaturity: ytm !== null ? String(ytm) : null,
              taxEquivalentYield: tey !== null ? String(tey) : null,
              withholdingTaxPercent: String(wht),
              isTaxExempt: wht === 0,
              lastTradedDate: r.lastTradedDate ? new Date(r.lastTradedDate) : new Date(),
              sourceTitle: r.sourceTitle || sourceTitle || null,
              sourceUrl: r.sourceUrl || sourceUrl || null,
              updatedAt: new Date(),
            },
          });
        upserted += 1;
      }
    } else if (type === 'tbills') {
      for (const r of records) {
        const gross = Number(r.weightedAverageRate);
        const wht = r.withholdingTaxPercent !== undefined ? Number(r.withholdingTaxPercent) : 15;
        const net = calculateNetYield(gross, wht);

        await db
          .insert(tbillAuctions)
          .values({
            id: crypto.randomUUID(),
            issueNumber: String(r.issueNumber).trim(),
            tenorDays: Number(r.tenorDays),
            auctionDate: new Date(r.auctionDate),
            valueDate: new Date(r.valueDate),
            maturityDate: new Date(r.maturityDate),
            weightedAverageRate: String(gross),
            withholdingTaxPercent: String(wht),
            netRate: String(net),
            amountOfferedKES: r.amountOfferedKES ?? null,
            bidsReceivedKES: r.bidsReceivedKES ?? null,
            amountAcceptedKES: r.amountAcceptedKES ?? null,
            sourceTitle: r.sourceTitle || sourceTitle || null,
            sourceUrl: r.sourceUrl || sourceUrl || null,
          })
          .onConflictDoUpdate({
            target: tbillAuctions.issueNumber,
            set: {
              weightedAverageRate: String(gross),
              netRate: String(net),
              amountAcceptedKES: r.amountAcceptedKES ?? null,
              sourceTitle: r.sourceTitle || sourceTitle || null,
              sourceUrl: r.sourceUrl || sourceUrl || null,
              updatedAt: new Date(),
            },
          });
        upserted += 1;
      }
    } else if (type === 'mmf') {
      for (const r of records) {
        const ear = Number(r.effectiveAnnualRate);
        const wht = r.withholdingTaxPercent !== undefined ? Number(r.withholdingTaxPercent) : 15;
        const net = calculateNetYield(ear, wht);

        await db.insert(mmfRates).values({
          id: crypto.randomUUID(),
          fundSlug: String(r.fundSlug).trim(),
          fundName: String(r.fundName).trim(),
          managerName: String(r.managerName).trim(),
          dailyRate: String(r.dailyRate ?? (ear / 365).toFixed(4)),
          effectiveAnnualRate: String(ear),
          withholdingTaxPercent: String(wht),
          netEffectiveRate: String(net),
          minInvestmentKES: r.minInvestmentKES ?? null,
          managementFeePercent:
            r.managementFeePercent !== undefined ? String(r.managementFeePercent) : null,
          assetUnderManagementKES: r.assetUnderManagementKES ?? null,
          currency: r.currency || 'KES',
          rateDate: new Date(r.rateDate),
          sourceTitle: r.sourceTitle || sourceTitle || null,
          sourceUrl: r.sourceUrl || sourceUrl || null,
        });
        upserted += 1;
      }
    } else if (type === 'dividends') {
      for (const r of records) {
        const amount = Number(r.amountPerShare);
        const wht = r.withholdingTaxPercent !== undefined ? Number(r.withholdingTaxPercent) : 5;
        const nonResWht =
          r.nonResidentWhtPercent !== undefined ? Number(r.nonResidentWhtPercent) : 15;

        await db.insert(corporateActions).values({
          id: crypto.randomUUID(),
          ticker: String(r.ticker).toUpperCase().trim(),
          companyName: String(r.companyName).trim(),
          actionType: String(r.actionType || 'DIVIDEND').toUpperCase(),
          amountPerShare: String(amount),
          currency: r.currency || 'KES',
          announcementDate: r.announcementDate ? new Date(r.announcementDate) : null,
          lastDayToRegister: r.lastDayToRegister ? new Date(r.lastDayToRegister) : null,
          bookClosureDate: new Date(r.bookClosureDate),
          paymentDate: r.paymentDate ? new Date(r.paymentDate) : null,
          withholdingTaxPercent: String(wht),
          nonResidentWhtPercent: String(nonResWht),
          netPayoutPerShare: String(calculateNetYield(amount, wht)),
          sourceTitle: r.sourceTitle || sourceTitle || null,
          sourceUrl: r.sourceUrl || sourceUrl || null,
        });
        upserted += 1;
      }
    } else if (type === 'macro') {
      for (const r of records) {
        await db
          .insert(macroBenchmarks)
          .values({
            id: crypto.randomUUID(),
            recordDate: new Date(r.recordDate),
            cbkCentralBankRate:
              r.cbkCentralBankRate !== undefined ? String(r.cbkCentralBankRate) : null,
            interbankRate: r.interbankRate !== undefined ? String(r.interbankRate) : null,
            inflationRate: r.inflationRate !== undefined ? String(r.inflationRate) : null,
            tbill91Day: r.tbill91Day !== undefined ? String(r.tbill91Day) : null,
            tbill182Day: r.tbill182Day !== undefined ? String(r.tbill182Day) : null,
            tbill364Day: r.tbill364Day !== undefined ? String(r.tbill364Day) : null,
            usdKesRate: r.usdKesRate !== undefined ? String(r.usdKesRate) : null,
            sourceTitle: r.sourceTitle || sourceTitle || null,
            sourceUrl: r.sourceUrl || sourceUrl || null,
          })
          .onConflictDoUpdate({
            target: macroBenchmarks.recordDate,
            set: {
              cbkCentralBankRate:
                r.cbkCentralBankRate !== undefined ? String(r.cbkCentralBankRate) : null,
              interbankRate: r.interbankRate !== undefined ? String(r.interbankRate) : null,
              inflationRate: r.inflationRate !== undefined ? String(r.inflationRate) : null,
              tbill91Day: r.tbill91Day !== undefined ? String(r.tbill91Day) : null,
              tbill182Day: r.tbill182Day !== undefined ? String(r.tbill182Day) : null,
              tbill364Day: r.tbill364Day !== undefined ? String(r.tbill364Day) : null,
              usdKesRate: r.usdKesRate !== undefined ? String(r.usdKesRate) : null,
              sourceTitle: r.sourceTitle || sourceTitle || null,
              sourceUrl: r.sourceUrl || sourceUrl || null,
            },
          });
        upserted += 1;
      }
    } else {
      return NextResponse.json({ success: false, error: 'Unsupported type.' }, { status: 400 });
    }

    await db.insert(ingestionRuns).values({
      id: crypto.randomUUID(),
      pipeline: `admin_ingest:${type}`,
      status: 'SUCCESS',
      recordsUpserted: upserted,
      sourceUrl: sourceUrl || null,
      notes: sourceTitle || `Ingested ${upserted} ${type} records`,
    });

    return NextResponse.json({ success: true, type, recordsUpserted: upserted });
  } catch (error) {
    console.error('API /api/admin/ingest error:', error);
    return NextResponse.json(
      { success: false, error: 'Ingestion failed.' },
      { status: 500 }
    );
  }
}
