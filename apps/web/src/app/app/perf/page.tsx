import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { PerfView } from './view';

export default async function PerfPage() {
  const { workspace } = await getActiveWorkspace();
  const collections = await db.collection.findMany({
    where: { workspaceId: workspace.id },
    include: {
      requests: { select: { id: true, name: true, method: true, url: true } },
    },
    orderBy: { name: 'asc' },
  });
  const recent = await db.perfRun.findMany({
    where: { perfTest: { workspaceId: workspace.id } },
    orderBy: { startedAt: 'desc' },
    take: 20,
    include: { perfTest: { select: { name: true } } },
  });
  return (
    <PerfView
      collections={collections.map((c) => ({
        id: c.id,
        name: c.name,
        requests: c.requests,
      }))}
      recent={recent.map((r) => ({
        id: r.id,
        name: r.perfTest.name,
        status: r.status,
        latencyP50: r.latencyP50,
        latencyP95: r.latencyP95,
        latencyP99: r.latencyP99,
        errRate: r.errRate,
        startedAt: r.startedAt.toISOString(),
        finishedAt: r.finishedAt?.toISOString() ?? null,
      }))}
    />
  );
}
