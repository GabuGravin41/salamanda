import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { syncAllMarketData } from '@/lib/market-sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const REVALIDATE_PATHS = ['/', '/mmf', '/tbills', '/bonds', '/compare', '/sources'] as const;

function timingSafeMatch(actual: string, expected: string): boolean {
  const actualBuf = Buffer.from(actual);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function isAuthorizedCronRequest(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const vercelCronHeader = request.headers.get('x-vercel-cron')?.trim() ?? '';

  if (cronSecret) {
    if (vercelCronHeader === '1') {
      return true;
    }
    const authHeader = request.headers.get('authorization')?.trim() ?? '';
    return timingSafeMatch(authHeader, `Bearer ${cronSecret}`);
  }

  return vercelCronHeader.length > 0;
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const result = await syncAllMarketData();

    for (const path of REVALIDATE_PATHS) {
      revalidatePath(path);
    }

    return NextResponse.json(
      { ok: true, ...result },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('API /api/cron/refresh error:', error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Market data sync failed.',
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
