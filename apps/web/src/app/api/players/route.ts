import { NextResponse } from 'next/server';
import { getInstitutionalPlayers } from '@salamanda/database';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const players = await getInstitutionalPlayers();
    return NextResponse.json(
      {
        success: true,
        data: players,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  } catch (error) {
    console.error('API /api/players error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load institutional players.' },
      { status: 500 }
    );
  }
}