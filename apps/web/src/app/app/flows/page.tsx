import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { FlowsView } from './view';

export default async function FlowsPage() {
  const { workspace } = await getActiveWorkspace();
  const [flows, collections] = await Promise.all([
    db.flow.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { updatedAt: 'desc' },
    }),
    db.collection.findMany({
      where: { workspaceId: workspace.id },
      include: { requests: { select: { id: true, name: true, method: true } } },
    }),
  ]);
  return (
    <FlowsView
      flows={flows.map((f) => ({
        id: f.id,
        name: f.name,
        graph: (f.graph as any) ?? { nodes: [], edges: [] },
        updatedAt: f.updatedAt.toISOString(),
      }))}
      collections={collections.map((c) => ({
        id: c.id,
        name: c.name,
        requests: c.requests,
      }))}
    />
  );
}
