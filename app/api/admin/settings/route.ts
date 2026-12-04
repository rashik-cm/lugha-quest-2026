import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { sqlClient } from '@/lib/db';

const toInt = (v: any) => {
  const n = Math.round(Number(v));
  return v !== '' && v != null && Number.isFinite(n) && n >= 1 ? n : null;
};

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
        title = ${s.title ?? null},
        subtitle = ${s.subtitle ?? null},
        brand_text = ${s.brand_text ?? null},
        admin_link_text = ${s.admin_link_text ?? null},
        hero_badge = ${s.hero_badge ?? null},
        category_heading = ${s.category_heading ?? null},
        category_description = ${s.category_description ?? null},
        sub_junior_info = ${s.sub_junior_info ?? null},
        junior_info = ${s.junior_info ?? null},
        senior_info = ${s.senior_info ?? null},
        participant_name_label = ${s.participant_name_label ?? null},
        name_placeholder = ${s.name_placeholder ?? null},
        institution_label = ${s.institution_label ?? null},
        competition_code_label = ${s.competition_code_label ?? null},
        code_placeholder = ${s.code_placeholder ?? null},
        start_button_text = ${s.start_button_text ?? null},
        instruction_text = ${s.instruction_text ?? null},
        quiz_heading = ${s.quiz_heading ?? null},
        quiz_instruction = ${s.quiz_instruction ?? null},
        submit_button_text = ${s.submit_button_text ?? null},
        completion_badge = ${s.completion_badge ?? null},
        completion_heading = ${s.completion_heading ?? null},
        completion_message = ${s.completion_message ?? null},
        footer_text = ${s.footer_text ?? null},
        accent_color = ${s.accent_color ?? null},
        secondary_color = ${s.secondary_color ?? null},
        background_color = ${s.background_color ?? null},
        panel_color = ${s.panel_color ?? null},
        text_color = ${s.text_color ?? null},
        muted_color = ${s.muted_color ?? null},
        button_text_color = ${s.button_text_color ?? null},
        logo_url = ${s.logo_url ?? null},
        page_background_image = ${s.page_background_image ?? null},
        font_family = ${s.font_family ?? null},
        competition_code = ${s.competition_code ?? null},
        sub_junior_minutes = ${toInt(s.sub_junior_minutes)},
        sub_junior_questions = ${toInt(s.sub_junior_questions)},
        junior_minutes = ${toInt(s.junior_minutes)},
        junior_questions = ${toInt(s.junior_questions)},
        senior_minutes = ${toInt(s.senior_minutes)},
        senior_questions = ${toInt(s.senior_questions)},
        show_leaderboard = ${!!s.show_leaderboard},
        require_camera = ${!!s.require_camera},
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
