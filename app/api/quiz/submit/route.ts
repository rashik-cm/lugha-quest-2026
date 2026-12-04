import { NextResponse } from 'next/server';
import { sqlClient } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const { participantId, answers, warnings } = await req.json();
    if (!participantId || !Array.isArray(answers)) {
      return NextResponse.json({ error: 'Invalid submission' }, { status: 400 });
    }
    const sql = sqlClient();
    const [p] = await sql`
      SELECT id, category, submitted_at, started_at, total,
             EXTRACT(EPOCH FROM (NOW() - started_at)) AS elapsed
      FROM participants WHERE id=${participantId}`;
    if (!p || p.submitted_at) {
      return NextResponse.json({ error: 'Submission not available' }, { status: 403 });
    }

    // Time limit: duration + 60 seconds grace
    const minutes = p.category === 'Sub Junior' ? 15 : p.category === 'Junior' ? 20 : 25;
    const timeUp = Number(p.elapsed) > minutes * 60 + 60;

    // Remove duplicate question IDs so one answer cannot be counted many times
    const seen = new Set<string>();
    const unique = answers.filter((a: any) => {
      const id = String(a.questionId);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });

    const ids = unique.map((a: any) => Number(a.questionId)).filter(Number.isFinite);
    const qs = await sql`SELECT id, answer FROM questions WHERE id = ANY(${ids}::bigint[])`;
    const answerMap = new Map(qs.map((q: any) => [String(q.id), Number(q.answer)]));

    let score = 0;
    if (!timeUp) {
      for (const a of unique) {
        if (answerMap.get(String(a.questionId)) === Number(a.answer)) score++;
      }
    }
    // Never count more than the number of questions given
    score = Math.min(score, Number(p.total) || score);

    // Number of times the participant left the page / fullscreen (0-99)
    const warnCount = Math.max(0, Math.min(99, Number(warnings) || 0));

    await sql`UPDATE participants SET score=${score}, warnings=${warnCount}, submitted_at=NOW() WHERE id=${participantId} AND submitted_at IS NULL`;

    // Score is intentionally NOT returned to the participant
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Database error' }, { status: 500 });
  }
}
