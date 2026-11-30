
import { NextRequest, NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { sqlClient } from '@/lib/db';

export async function DELETE(req: NextRequest) {
  if (!await isAdmin()) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = Number(body?.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Invalid result ID' }, { status: 400 });
    }

    const sql = sqlClient();
    const deleted = await sql`
      DELETE FROM participants WHERE id = ${id} RETURNING id
    `;

    if (!deleted.length) {
      return NextResponse.json({ error: 'Result not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, id });
  } catch {
    return NextResponse.json({ error: 'Could not delete result' }, { status: 500 });
  }
}
