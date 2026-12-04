import { NextResponse } from 'next/server';
import { sqlClient } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // NOTE: competition_code is intentionally NOT selected (must stay private)
    const [s] = await sqlClient()`
      SELECT title, subtitle, brand_text, admin_link_text, hero_badge,
             category_heading, category_description,
             sub_junior_info, junior_info, senior_info,
             sub_junior_minutes, sub_junior_questions,
             junior_minutes, junior_questions,
             senior_minutes, senior_questions,
             participant_name_label, name_placeholder, institution_label,
             competition_code_label, code_placeholder,
             start_button_text, instruction_text, quiz_heading, quiz_instruction,
             submit_button_text, completion_badge, completion_heading,
             completion_message, footer_text,
             accent_color, secondary_color, background_color, panel_color,
             text_color, muted_color, button_text_color,
             logo_url, page_background_image, font_family,
             show_leaderboard, require_camera, status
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
