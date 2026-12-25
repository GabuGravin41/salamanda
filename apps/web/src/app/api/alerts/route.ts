import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db, alertSubscriptions } from '@salamanda/database';

export const dynamic = 'force-dynamic';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_TYPES = new Set(['RETAIL', 'IFA', 'DIASPORA', 'SACCO_CHAMA']);

export async function POST(req: NextRequest) {
  if (!db) {
    return NextResponse.json(
      { success: false, error: 'Database is not configured.' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const investorType = VALID_TYPES.has(String(body.investorType || '').toUpperCase())
      ? String(body.investorType).toUpperCase()
      : 'RETAIL';

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    const notifyIfbAuctions = Boolean(body.notifyIfbAuctions ?? true);
    const notifyTbillWeekly = Boolean(body.notifyTbillWeekly ?? true);
    const notifyMmfChanges = Boolean(body.notifyMmfChanges ?? true);
    const notifyNseDividends = Boolean(body.notifyNseDividends ?? false);

    await db
      .insert(alertSubscriptions)
      .values({
        id: crypto.randomUUID(),
        email,
        investorType,
        notifyIfbAuctions,
        notifyTbillWeekly,
        notifyMmfChanges,
        notifyNseDividends,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: alertSubscriptions.email,
        set: {
          investorType,
          notifyIfbAuctions,
          notifyTbillWeekly,
          notifyMmfChanges,
          notifyNseDividends,
          isActive: true,
          updatedAt: new Date(),
        },
      });

    return NextResponse.json({
      success: true,
      message: 'Alert preferences saved to Neon Postgres.',
    });
  } catch (error) {
    console.error('API /api/alerts error:', error);
    return NextResponse.json(
      { success: false, error: 'Unable to save alert subscription.' },
      { status: 500 }
    );
  }
}
