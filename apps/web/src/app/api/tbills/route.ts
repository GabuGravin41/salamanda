import { NextRequest, NextResponse } from 'next/server';
import { getLatestTBillAuctions, isDbConfigured } from '@salamanda/database';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const limitParam = Number(req.nextUrl.searchParams.get('limit') || '12');
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(1, limitParam), 50) : 12;

    const data = await getLatestTBillAuctions(limit);
    return NextResponse.json(
      {
        success: true,
        dbConfigured: isDbConfigured,
        count: data.length,
        data,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  } catch (error) {
    console.error('API /api/tbills error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load Treasury Bill auction records.' },
      { status: 500 }
    );
  }
}
