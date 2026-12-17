import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sql = neon(process.env.DATABASE_URL!);

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const rows = await sql`SELECT mime_type, audio_base64 FROM audio_recordings WHERE id = ${Number(id)}`;
  if (!rows.length) return new Response("Not found", { status: 404 });

  const buf = Buffer.from(rows[0].audio_base64 as string, "base64");
  return new Response(buf, {
    headers: {
      "Content-Type": rows[0].mime_type as string,
      "Content-Length": String(buf.length),
      "Cache-Control": "private, no-store",
    },
  });
}
