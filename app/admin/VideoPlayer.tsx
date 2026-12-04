'use client';
import { useEffect, useState } from 'react';

export default function VideoPlayer({ participantId }: { participantId: number }) {
  const [parts, setParts] = useState<string[] | null>(null);
  const [i, setI] = useState(0);

  useEffect(() => {
    fetch(`/api/admin/video/${participantId}`, { cache: 'no-store' })
      .then(r => r.json()).then(d => setParts(d.parts || [])).catch(() => setParts([]));
  }, [participantId]);

  if (parts === null) return <span className="small">Loading video…</span>;
  if (!parts.length) return <span className="small">No video</span>;
  return (
    <div>
      <video
        key={parts[i]}
        src={`/api/admin/video/${participantId}?p=${encodeURIComponent(parts[i])}`}
        controls playsInline autoPlay={i > 0}
        style={{ width: '100%', maxWidth: 480 }}
        onEnded={() => i < parts.length - 1 && setI(i + 1)}
      />
      <div className="small">Part {i + 1} / {parts.length}</div>
    </div>
  );
}
