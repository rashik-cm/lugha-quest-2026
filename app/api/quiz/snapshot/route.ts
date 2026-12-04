import { NextResponse } from 'next/server';
import { sqlClient } from '@/lib/db';

const FLAGS = ['no_face', 'multiple_faces', 'left_page', 'camera_off', 'no_camera'];

export async function POST(req: Request) {
  try {
    const { participantId, image, flag } = await req.json();
    const pid = Number(participantId);
    if (
      !Number.isInteger(pid) ||
      typeof image !== 'string' ||
      !image.startsWith('data:image/jpeg;base64,') ||
      image.length > 150000
    ) {
      return NextResponse.json({ error: 'Bad request' }, { status: 400 });
    }
    const sql = sqlClient();
    const [p] = await sql`SELECT id FROM participants WHERE id=${pid} AND submitted_at IS NULL`;
    if (!p) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
    const [c] = await sql`SELECT count(*)::int AS n FROM proctor_snapshots WHERE participant_id=${pid}`;
    if (c.n >= 400) return NextResponse.json({ error: 'Limit reached' }, { status: 429 });
    const f = typeof flag === 'string' && FLAGS.includes(flag) ? flag : null;
    await sql`INSERT INTO proctor_snapshots(participant_id, flag, image) VALUES(${pid}, ${f}, ${image})`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Error' }, { status: 500 });
  }
}
