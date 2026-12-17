import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sql = neon(process.env.DATABASE_URL!);

// Participant page uploads a voice segment here (no admin needed)
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("audio") as File | null;
    const participantId = String(form.get("participantId") || "");
    const questionIndex = Number(form.get("questionIndex") || 0);

    if (!file || !participantId || file.size === 0) {
      return NextResponse.json({ error: "bad request" }, { status: 400 });
    }
    if (file.size > 4 * 1024 * 1024) {
      return NextResponse.json({ error: "too large" }, { status: 413 });
    }

    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    await sql`INSERT INTO audio_recordings (participant_id, question_index, mime_type, audio_base64)
              VALUES (${participantId}, ${questionIndex}, ${file.type || "audio/webm"}, ${base64})`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}

// Admin only: GET /api/audio?participantId=12 -> list of clips (no audio data)
export async function GET(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const pid = new URL(req.url).searchParams.get("participantId");
  if (!pid) return NextResponse.json({ error: "participantId required" }, { status: 400 });
  const rows = await sql`SELECT id, question_index, created_at FROM audio_recordings
                         WHERE participant_id = ${pid} ORDER BY question_index, id`;
  return NextResponse.json(rows);
}
