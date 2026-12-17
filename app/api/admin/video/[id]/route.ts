import { list, get } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const pid = Number(id);
  if (!Number.isInteger(pid)) return NextResponse.json({ error: 'Bad id' }, { status: 400 });

  const p = new URL(req.url).searchParams.get('p');
  if (!p) {
    const { blobs } = await list({ prefix: `videos/${pid}/` });
    return NextResponse.json({ parts: blobs.map(b => b.pathname).sort() });
  }
  if (!p.startsWith(`videos/${pid}/`)) {
    return NextResponse.json({ error: 'Bad path' }, { status: 400 });
  }
  const result = await get(p, { access: 'private' });
  if (!result || result.statusCode !== 200) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return new Response(result.stream, {
    headers: {
      'Content-Type': p.endsWith('.mp4') ? 'video/mp4' : 'video/webm',
      'Cache-Control': 'private, no-store',
    },
  });
}
