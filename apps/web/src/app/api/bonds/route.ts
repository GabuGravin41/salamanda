import { NextRequest, NextResponse } from 'next/server';
import { getActiveBonds, isDbConfigured } from '@salamanda/database';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const typeParam = req.nextUrl.searchParams.get('type')?.toUpperCase();
    const bondType =
      typeParam === 'IFB' || typeParam === 'FXD' || typeParam === 'TBILL'
        ? typeParam
        : undefined;

    const data = await getActiveBonds(bondType);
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
    console.error('API /api/bonds error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load sovereign bond records.' },
      { status: 500 }
    );
  }
}
