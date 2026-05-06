import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { NotebooksView } from './view';

export default async function NotebooksPage() {
  const { workspace } = await getActiveWorkspace();
  const flows = await db.flow.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { updatedAt: 'desc' },
  });
  const notebooks = flows
    .filter((f) => (f.graph as any)?.kind === 'NOTEBOOK')
    .map((f) => ({
      id: f.id,
      name: f.name,
      cells: ((f.graph as any)?.cells ?? []) as Array<{
        id: string;
        kind: 'MARKDOWN' | 'REQUEST';
        content?: string;
        requestId?: string;
      }>,
      updatedAt: f.updatedAt.toISOString(),
    }));
  const collections = await db.collection.findMany({
    where: { workspaceId: workspace.id },
    include: { requests: { select: { id: true, name: true, method: true } } },
  });
  return (
    <NotebooksView
      notebooks={notebooks}
      collections={collections.map((c) => ({ id: c.id, name: c.name, requests: c.requests }))}
    />
  );
}
