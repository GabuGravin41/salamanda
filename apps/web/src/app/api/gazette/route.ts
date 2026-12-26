import { NextRequest, NextResponse } from 'next/server';
import { loadGazetteFeed } from '../../../lib/gazette/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const limitParam = Number(req.nextUrl.searchParams.get('limit') || '100');
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 250) : 100;
    const categoryParam = req.nextUrl.searchParams.get('category')?.trim();
    const countyParam = req.nextUrl.searchParams.get('county')?.trim();

    const feed = await loadGazetteFeed(limit);
    let data = feed.data;

    if (categoryParam && categoryParam !== 'All') {
      data = data.filter((n) => n.type.toLowerCase() === categoryParam.toLowerCase());
    }
    if (countyParam && countyParam !== 'All counties') {
      data = data.filter((n) => n.county.toLowerCase() === countyParam.toLowerCase());
    }

    return NextResponse.json(
      {
        success: true,
        source: feed.source,
        lastUpdated: feed.lastUpdated,
        issue: feed.issue,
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
    console.error('API /api/gazette error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load Kenya Gazette notices.' },
      { status: 500 }
    );
  }
}
