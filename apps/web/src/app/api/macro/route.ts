import { NextResponse } from 'next/server';
import {
  getLatestMacroBenchmark,
  getRecentIngestionRuns,
  isDbConfigured,
} from '@salamanda/database';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [macro, ingestionRuns] = await Promise.all([
      getLatestMacroBenchmark(),
      getRecentIngestionRuns(15),
    ]);
    return NextResponse.json(
      {
        success: true,
        dbConfigured: isDbConfigured,
        data: macro,
        ingestionRuns,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  } catch (error) {
    console.error('API /api/macro error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load macro benchmarks.' },
      { status: 500 }
    );
  }
}
