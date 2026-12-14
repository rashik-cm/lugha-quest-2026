import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";

const sql = neon(process.env.DATABASE_URL!);

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("audio") as File;
  const participantId = String(form.get("participantId"));
  const questionIndex = Number(form.get("questionIndex"));
  if (!file || !participantId) return NextResponse.json({ error: "bad" }, { status: 400 });

  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  await sql`INSERT INTO audio_recordings (participant_id, question_index, mime_type, audio_base64)
            VALUES (${participantId}, ${questionIndex}, ${file.type}, ${base64})`;
  return NextResponse.json({ ok: true });
}

// Admin: GET /api/audio?participantId=xxx -> list of clips (no audio data)
export async function GET(req: Request) {
  // TODO: ninte existing admin auth check ivide add cheyyanam
  const pid = new URL(req.url).searchParams.get("participantId");
  const rows = await sql`SELECT id, question_index, created_at FROM audio_recordings
                         WHERE participant_id = ${pid} ORDER BY question_index, id`;
  return NextResponse.json(rows);
}
