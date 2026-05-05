import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { Sparkles, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export default async function ActivityPage() {
  const { workspace } = await getActiveWorkspace();
  const [history, runs, monitorRuns, hits] = await Promise.all([
    db.historyEntry.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { ranAt: 'desc' },
      take: 30,
      include: { user: { select: { name: true, email: true, image: true } } },
    }),
    db.run.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { startedAt: 'desc' },
      take: 30,
      include: {
        collection: { select: { name: true } },
        startedBy: { select: { name: true, email: true } },
      },
    }),
    db.monitorRun.findMany({
      where: { monitor: { workspaceId: workspace.id } },
      orderBy: { ranAt: 'desc' },
      take: 30,
      include: { monitor: { include: { collection: { select: { name: true } } } } },
    }),
    db.mockHit.findMany({
      where: { mockServer: { workspaceId: workspace.id } },
      orderBy: { ts: 'desc' },
      take: 30,
      include: { mockServer: { select: { name: true } } },
    }),
  ]);

  type Item = { ts: Date; kind: string; line: React.ReactNode; href?: string };
  const items: Item[] = [
    ...history.map((h) => ({
      ts: h.ranAt,
      kind: 'request',
      href: `/app/h/${h.id}`,
      line: (
        <>
          <span className="font-medium">
            {h.user.name ?? h.user.email ?? '—'}
          </span>{' '}
          ran <code className="font-mono text-xs">{(h.requestSnapshot as any)?.method} {(h.requestSnapshot as any)?.url}</code>
          <span className="text-muted-foreground">
            {' '}
            → {(h.responseSnapshot as any)?.status} ({h.durationMs}ms)
          </span>
        </>
      ),
    })),
    ...runs.map((r) => ({
      ts: r.startedAt,
      kind: 'run',
      href: `/app/c/${r.collectionId}`,
      line: (
        <>
          <span className="font-medium">
            {r.startedBy.name ?? r.startedBy.email ?? '—'}
          </span>{' '}
          ran collection <span className="font-medium">{r.collection.name}</span>
          <span className="text-muted-foreground"> · {r.status}</span>
        </>
      ),
    })),
    ...monitorRuns.map((m) => ({
      ts: m.ranAt,
      kind: 'monitor',
      line: (
        <>
          Monitor for <span className="font-medium">{m.monitor.collection.name}</span>{' '}
          <span className="text-muted-foreground">→ {m.status}</span>
        </>
      ),
    })),
    ...hits.map((h) => ({
      ts: h.ts,
      kind: 'mock',
      line: (
        <>
          Mock <span className="font-medium">{h.mockServer.name}</span> served{' '}
          <code className="font-mono text-xs">{(h.request as any)?.method} {(h.request as any)?.path}</code>
        </>
      ),
    })),
  ].sort((a, b) => +b.ts - +a.ts);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 py-3">
        <h1 className="text-sm font-semibold">Activity</h1>
        <p className="text-xs text-muted-foreground">
          Recent requests, runs, monitor hits, and mock hits in this workspace.
        </p>
      </div>
      <div className="flex-1 overflow-auto">
        {items.length === 0 ? (
          <div className="grid h-full place-items-center text-center text-sm text-muted-foreground">
            <div>
              <Sparkles className="mx-auto mb-2 size-8 opacity-50" />
              <div>Nothing yet — send your first request.</div>
            </div>
          </div>
        ) : (
          <ul className="text-xs">
            {items.map((it, i) => (
              <li key={i} className="flex items-center gap-3 border-b px-4 py-2.5 hover:bg-muted/30">
                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                  {it.kind}
                </span>
                <span className="flex-1 truncate">{it.line}</span>
                <span className="text-muted-foreground">
                  {it.ts.toLocaleString()}
                </span>
                {it.href && (
                  <Link href={it.href} className="text-muted-foreground hover:text-foreground">
                    <ArrowRight className="size-3" />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
