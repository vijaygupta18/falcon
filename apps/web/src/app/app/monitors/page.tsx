import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { MonitorsView } from './view';

export default async function MonitorsPage() {
  const { workspace } = await getActiveWorkspace();
  const [monitors, collections, envs] = await Promise.all([
    db.monitor.findMany({
      where: { workspaceId: workspace.id },
      include: {
        collection: { select: { name: true } },
        environment: { select: { name: true } },
        runs: { orderBy: { ranAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    }),
    db.collection.findMany({
      where: { workspaceId: workspace.id },
      select: { id: true, name: true, _count: { select: { requests: true } } },
      orderBy: { name: 'asc' },
    }),
    db.environment.findMany({
      where: { workspaceId: workspace.id },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return (
    <MonitorsView
      monitors={monitors.map((m) => ({
        id: m.id,
        cron: m.cron,
        status: m.status,
        collectionId: m.collectionId,
        collectionName: m.collection.name,
        environmentName: m.environment?.name,
        alerts: m.alerts as any,
        lastRunAt: m.runs[0]?.ranAt.toISOString() ?? null,
        lastStatus: m.runs[0]?.status ?? null,
      }))}
      collections={collections.map((c) => ({
        id: c.id,
        name: c.name,
        requestCount: c._count.requests,
      }))}
      envs={envs}
    />
  );
}
