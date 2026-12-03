import { NextResponse } from 'next/server';
import { sqlClient } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // NOTE: competition_code is intentionally NOT selected (must stay private)
    const [s] = await sqlClient()`
      SELECT title, subtitle, hero_badge, category_heading, category_description,
             participant_name_label, institution_label, competition_code_label,
             start_button_text, instruction_text, quiz_heading, submit_button_text,
             completion_badge, completion_heading, completion_message, footer_text,
             accent_color, secondary_color, background_color, panel_color,
             text_color, muted_color, button_text_color,
             logo_url, page_background_image, font_family, status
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
