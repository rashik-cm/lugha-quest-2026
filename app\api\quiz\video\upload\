import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { sqlClient } from '@/lib/db';

export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const pid = Number(clientPayload);
        if (!Number.isInteger(pid) || !pathname.startsWith(`videos/${pid}/`)) {
          throw new Error('Invalid upload');
        }
        const sql = sqlClient();
        const [p] = await sql`SELECT id FROM participants WHERE id=${pid}`;
        if (!p) throw new Error('Unknown participant');
        return {
          allowedContentTypes: ['video/webm', 'video/mp4'],
          maximumSizeInBytes: 60 * 1024 * 1024,
          addRandomSuffix: false,
          allowOverwrite: true,
        };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Upload error' }, { status: 400 });
  }
}
