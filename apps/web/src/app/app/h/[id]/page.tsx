import { notFound } from 'next/navigation';
import { db } from '@falcon/db';
import { requireUser } from '@/lib/workspace';

export default async function HistoryDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const h = await db.historyEntry.findFirst({ where: { id, userId: user.id } });
  if (!h) notFound();

  const req = h.requestSnapshot as any;
  const res = h.responseSnapshot as any;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b px-4 py-3">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-mono font-bold">{req.method}</span>
          <code className="font-mono text-muted-foreground">{req.url}</code>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {new Date(h.ranAt).toLocaleString()} · {h.durationMs} ms
        </p>
      </div>
      <div className="grid flex-1 grid-cols-2 overflow-hidden">
        <div className="overflow-auto border-r p-4 text-xs">
          <h2 className="mb-2 text-[10px] uppercase tracking-wide text-muted-foreground">Request</h2>
          <pre className="whitespace-pre-wrap font-mono">{JSON.stringify(req, null, 2)}</pre>
        </div>
        <div className="overflow-auto p-4 text-xs">
          <h2 className="mb-2 text-[10px] uppercase tracking-wide text-muted-foreground">Response</h2>
          <pre className="whitespace-pre-wrap font-mono">{JSON.stringify(res, null, 2)}</pre>
        </div>
      </div>
    </div>
  );
}
