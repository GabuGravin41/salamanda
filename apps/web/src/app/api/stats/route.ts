import { NextResponse } from 'next/server';
import { getMacroMetrics } from '@salamanda/database';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const metrics = await getMacroMetrics();
    return NextResponse.json(
      {
        success: true,
        data: metrics,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  } catch (error) {
    console.error('API /api/stats error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load macro statistics.' },
      { status: 500 }
    );
  }
}
