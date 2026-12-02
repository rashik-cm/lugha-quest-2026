import { NextResponse } from 'next/server';
import { sqlClient } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const { name, institution, category, competition_code } = await req.json();
    if (!name?.trim() || !institution?.trim() || !['Sub Junior', 'Junior', 'Senior'].includes(category)) {
      return NextResponse.json({ error: 'Please complete all fields' }, { status: 400 });
    }
    const sql = sqlClient();
    const [settings] = await sql`SELECT status,competition_code FROM settings WHERE id=1`;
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

    const limit = category === 'Sub Junior' ? 20 : category === 'Junior' ? 25 : 30;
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
      duration: category === 'Sub Junior' ? 15 : category === 'Junior' ? 20 : 25,
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Database error' }, { status: 500 });
  }
}
