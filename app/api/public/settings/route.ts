import { NextResponse } from 'next/server';
import { sqlClient } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [s] = await sqlClient()`
      SELECT title, subtitle, accent_color, secondary_color, background_color,
             panel_color, text_color, muted_color, button_text_color,
             logo_url, page_background_image, status
      FROM settings WHERE id = 1`;
    return NextResponse.json(s || {}, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json({
      title: 'LUGHA QUEST 2026',
      subtitle: 'Arabic Language Day Competition',
      status: 'Draft',
      accent_color: '#d7a84b',
    });
  }
}
