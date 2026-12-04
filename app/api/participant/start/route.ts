import { NextResponse } from 'next/server';
import { sqlClient } from '@/lib/db';

const clamp = (v: any, d: number, hi: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, hi) : d;
};

export async function POST(req: Request) {
  try {
    const { name, institution, category, competition_code } = await req.json();
    if (!name?.trim() || !institution?.trim() || !['Sub Junior', 'Junior', 'Senior'].includes(category)) {
      return NextResponse.json({ error: 'Please complete all fields' }, { status: 400 });
    }
    const sql = sqlClient();
    const [settings] = await sql`
      SELECT status, competition_code,
             sub_junior_minutes, sub_junior_questions,
             junior_minutes, junior_questions,
             senior_minutes, senior_questions
      FROM settings WHERE id=1`;
    if (!settings || settings.status !== 'Active') {
      return NextResponse.json({ error: 'Competition is not open yet' }, { status: 403 });
    }
    if (competition_code !== settings.competition_code) {
      return NextResponse.json({ error: 'Invalid competition code' }, { status: 403 });
    }

    const [existing] = await sql`
      SELECT id FROM participants
      WHERE lower(name)=lower(${name.trim()})
        AND lower(institution)=lower(${institution.trim()})
        AND category=${category}
        AND competition_code=${competition_code}
      LIMIT 1`;
    if (existing) {
      return NextResponse.json({ error: 'You have already attempted this competition' }, { status: 403 });
    }

    const duration =
      category === 'Sub Junior' ? clamp(settings.sub_junior_minutes, 15, 240)
      : category === 'Junior' ? clamp(settings.junior_minutes, 20, 240)
      : clamp(settings.senior_minutes, 25, 240);
    const limit =
      category === 'Sub Junior' ? clamp(settings.sub_junior_questions, 20, 200)
      : category === 'Junior' ? clamp(settings.junior_questions, 25, 200)
      : clamp(settings.senior_questions, 30, 200);

    const rows = await sql`SELECT id,question,options FROM questions WHERE category=${category} ORDER BY random() LIMIT ${limit}`;
    if (rows.length === 0) {
      return NextResponse.json({ error: 'No questions have been added for this category' }, { status: 400 });
    }

    const [participant] = await sql`
      INSERT INTO participants(name,institution,category,competition_code,total)
      VALUES(${name.trim()},${institution.trim()},${category},${competition_code},${rows.length})
      RETURNING id`;

    return NextResponse.json({
      participantId: participant.id,
      questions: rows.map((q: any) => ({ id: q.id, question: q.question, options: q.options })),
      duration,
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Database error' }, { status: 500 });
  }
}
