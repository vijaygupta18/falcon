import { notFound } from 'next/navigation';
import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { FlowCanvas } from './canvas';

export default async function FlowDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { workspace } = await getActiveWorkspace();
  const flow = await db.flow.findFirst({ where: { id, workspaceId: workspace.id } });
  if (!flow) notFound();
  const collections = await db.collection.findMany({
    where: { workspaceId: workspace.id },
    include: { requests: { select: { id: true, name: true, method: true } } },
  });
  return (
    <FlowCanvas
      flow={{ id: flow.id, name: flow.name, graph: (flow.graph as any) ?? { nodes: [], edges: [] } }}
      collections={collections.map((c) => ({
        id: c.id,
        name: c.name,
        requests: c.requests,
      }))}
    />
  );
}
