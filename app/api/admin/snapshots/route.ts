import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { sqlClient } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const sql = sqlClient();
    const pid = Number(new URL(req.url).searchParams.get('participantId'));
    if (Number.isInteger(pid) && pid > 0) {
      const rows = await sql`
        SELECT id, taken_at, flag, image
        FROM proctor_snapshots
        WHERE participant_id = ${pid}
        ORDER BY taken_at ASC`;
      return NextResponse.json({ rows });
    }
    const rows = await sql`
      SELECT participant_id, count(*)::int AS total, count(flag)::int AS flagged
      FROM proctor_snapshots
      GROUP BY participant_id`;
    return NextResponse.json({ rows });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Database error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const sql = sqlClient();
    const body = await req.json().catch(() => ({}));
    const pid = Number(body?.participantId);
    if (Number.isInteger(pid) && pid > 0) {
      await sql`DELETE FROM proctor_snapshots WHERE participant_id = ${pid}`;
    } else {
      await sql`DELETE FROM proctor_snapshots`;
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Database error' }, { status: 500 });
  }
}
