import { neon } from "@neondatabase/serverless";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sql = neon(process.env.DATABASE_URL!);

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  // TODO: admin auth check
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
