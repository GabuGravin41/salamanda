import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db, alertSubscriptions } from '@salamanda/database';

export const dynamic = 'force-dynamic';

const MAX_EMAIL_LENGTH = 254;
const EMAIL_REGEX = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const VALID_TYPES = new Set(['RETAIL', 'IFA', 'DIASPORA', 'SACCO_CHAMA']);

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const MAX_TRACKED_IPS = 5000;
const ipRateLimits = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (ipRateLimits.size > MAX_TRACKED_IPS) {
    for (const [key, entry] of ipRateLimits.entries()) {
      if (entry.resetAt <= now) {
        ipRateLimits.delete(key);
      }
    }
  }

  const existing = ipRateLimits.get(ip);
  if (!existing || existing.resetAt <= now) {
    ipRateLimits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }

  existing.count += 1;
  return false;
}

export async function POST(req: NextRequest) {
  const clientIp = getClientIp(req);
  if (isRateLimited(clientIp)) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please try again later.' },
      { status: 429, headers: { 'Retry-After': '900' } }
    );
  }

  if (!db) {
    return NextResponse.json(
      { success: false, error: 'Database is not configured.' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const investorType = VALID_TYPES.has(String(body?.investorType || '').toUpperCase())
      ? String(body.investorType).toUpperCase()
      : 'RETAIL';

    if (!email || email.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    const notifyIfbAuctions = Boolean(body?.notifyIfbAuctions ?? true);
    const notifyTbillWeekly = Boolean(body?.notifyTbillWeekly ?? true);
    const notifyMmfChanges = Boolean(body?.notifyMmfChanges ?? true);
    const notifyNseDividends = Boolean(body?.notifyNseDividends ?? false);

    // Do not allow anonymous callers to silently overwrite an existing subscriber's preferences.
    const inserted = await db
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
      .onConflictDoNothing({ target: alertSubscriptions.email })
      .returning({ id: alertSubscriptions.id });

    if (inserted.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Subscription request received.',
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Alert preferences saved.',
    });
  } catch (error) {
    console.error('API /api/alerts error:', error);
    return NextResponse.json(
      { success: false, error: 'Unable to save alert subscription.' },
      { status: 500 }
    );
  }
}
