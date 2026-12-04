import { NextResponse } from 'next/server';
import { sqlClient } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const sql = sqlClient();
    const [s] = await sql`SELECT show_leaderboard FROM settings WHERE id = 1`;
    if (!s?.show_leaderboard) {
      return NextResponse.json({ published: false, rows: [] }, { headers });
    }
    const rows = await sql`
      SELECT name, institution, category, score, total
      FROM participants
      WHERE submitted_at IS NOT NULL AND score IS NOT NULL
      ORDER BY score DESC, submitted_at ASC`;
    return NextResponse.json({ published: true, rows }, { headers });
  } catch {
    return NextResponse.json({ published: false, rows: [] }, { headers });
  }
}
