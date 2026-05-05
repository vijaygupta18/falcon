import { db } from '@falcon/db';
import { requireUser } from '@/lib/workspace';
import Link from 'next/link';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export default async function HistoryPage() {
  const user = await requireUser();
  const entries = await db.historyEntry.findMany({
    where: { userId: user.id },
    orderBy: { ranAt: 'desc' },
    take: 200,
  });

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b px-4 py-3">
        <h1 className="text-sm font-semibold">History</h1>
        <p className="text-xs text-muted-foreground">
          Last 200 requests, newest first. Click to inspect.
        </p>
      </div>
      {entries.length === 0 ? (
        <div className="grid flex-1 place-items-center text-sm text-muted-foreground">
          No requests yet — send your first one from any request tab.
        </div>
      ) : (
        <ul className="flex-1 overflow-auto text-xs">
          {entries.map((h) => {
            const req = h.requestSnapshot as any;
            const res = h.responseSnapshot as any;
            const status = res?.status ?? 0;
            const ok = status >= 200 && status < 300;
            const tests = (res?.tests ?? []) as any[];
            const failed = tests.filter((t: any) => !t.passed).length;
            return (
              <li key={h.id} className="border-b">
                <Link
                  href={`/app/h/${h.id}`}
                  className="grid grid-cols-[60px_60px_1fr_120px_80px_60px] items-center gap-3 px-4 py-2 hover:bg-muted/50"
                >
                  <span
                    className={
                      'rounded px-1.5 py-0.5 text-center font-mono text-[10px] font-bold ' +
                      methodColor(req?.method)
                    }
                  >
                    {req?.method ?? '—'}
                  </span>
                  <span className="flex items-center gap-1">
                    {ok ? (
                      <CheckCircle2 className="size-3 text-success" />
                    ) : (
                      <AlertCircle className="size-3 text-destructive" />
                    )}
                    <span className={ok ? 'text-success' : 'text-destructive'}>{status}</span>
                  </span>
                  <span className="truncate font-mono">{req?.url}</span>
                  <span className="text-muted-foreground">
                    {new Date(h.ranAt).toLocaleString()}
                  </span>
                  <span className="text-muted-foreground">{h.durationMs} ms</span>
                  {tests.length > 0 ? (
                    <span className={failed ? 'text-destructive' : 'text-success'}>
                      tests {tests.length - failed}/{tests.length}
                    </span>
                  ) : (
                    <span />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function methodColor(m?: string) {
  switch (m) {
    case 'GET': return 'bg-success/10 text-success';
    case 'POST': return 'bg-yellow-500/10 text-yellow-500';
    case 'PUT': return 'bg-blue-500/10 text-blue-500';
    case 'PATCH': return 'bg-cyan-500/10 text-cyan-500';
    case 'DELETE': return 'bg-destructive/10 text-destructive';
    default: return 'bg-muted text-muted-foreground';
  }
}
