import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import Link from 'next/link';
import { Activity } from 'lucide-react';

export default async function MonitorsPage() {
  const { workspace } = await getActiveWorkspace();
  const monitors = await db.monitor.findMany({
    where: { workspaceId: workspace.id },
    include: {
      collection: true,
      runs: { orderBy: { ranAt: 'desc' }, take: 1 },
    },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b px-4 py-3">
        <h1 className="text-sm font-semibold">Monitors</h1>
        <p className="text-xs text-muted-foreground">
          Cron-scheduled collection runs with alerts. Worker service runs them.
        </p>
      </div>
      {monitors.length === 0 ? (
        <div className="grid flex-1 place-items-center text-center text-sm text-muted-foreground">
          <div>
            <Activity className="mx-auto mb-2 size-8 opacity-50" />
            <div>No monitors yet.</div>
            <div className="mt-1 text-xs">
              Pick a collection from the sidebar → "Schedule monitor" (CLI <code className="rounded bg-muted px-1">falcon monitor</code> works today).
            </div>
          </div>
        </div>
      ) : (
        <ul className="flex-1 overflow-auto text-xs">
          {monitors.map((m) => {
            const last = m.runs[0];
            return (
              <li key={m.id} className="border-b">
                <Link
                  href={`/app/c/${m.collectionId}`}
                  className="grid grid-cols-[1fr_120px_120px_80px] items-center gap-3 px-4 py-3 hover:bg-muted/50"
                >
                  <div>
                    <div className="font-medium">{m.collection.name}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">{m.cron}</div>
                  </div>
                  <span
                    className={
                      'rounded px-2 py-0.5 text-[10px] ' +
                      (m.status === 'ACTIVE'
                        ? 'bg-success/10 text-success'
                        : 'bg-muted text-muted-foreground')
                    }
                  >
                    {m.status}
                  </span>
                  <span className="text-muted-foreground">
                    {last ? new Date(last.ranAt).toLocaleString() : '—'}
                  </span>
                  <span
                    className={
                      last?.status === 'PASSED'
                        ? 'text-success'
                        : last?.status === 'FAILED'
                          ? 'text-destructive'
                          : 'text-muted-foreground'
                    }
                  >
                    {last?.status ?? '—'}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
