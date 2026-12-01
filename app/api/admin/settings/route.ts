import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { sqlClient } from '@/lib/db';

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const s = await req.json();
    if (!['Draft', 'Active', 'Closed'].includes(s.status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }
    await sqlClient()`
      UPDATE settings SET
        title = ${s.title},
        subtitle = ${s.subtitle},
        accent_color = ${s.accent_color},
        secondary_color = ${s.secondary_color ?? null},
        background_color = ${s.background_color ?? null},
        panel_color = ${s.panel_color ?? null},
        text_color = ${s.text_color ?? null},
        muted_color = ${s.muted_color ?? null},
        button_text_color = ${s.button_text_color ?? null},
        logo_url = ${s.logo_url ?? null},
        background_image_url = ${s.background_image_url ?? null},
        competition_code = ${s.competition_code},
        status = ${s.status},
        updated_at = NOW()
      WHERE id = 1`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Database error' },
      { status: 500 }
    );
  }
}
