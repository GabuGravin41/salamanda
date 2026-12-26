import { NextResponse } from 'next/server';
import { getUpcomingDividends, isDbConfigured } from '@salamanda/database';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await getUpcomingDividends(30);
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
    console.error('API /api/dividends error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load NSE corporate actions.' },
      { status: 500 }
    );
  }
}
