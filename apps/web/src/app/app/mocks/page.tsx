import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { MocksView } from './view';

export default async function MocksPage() {
  const { workspace } = await getActiveWorkspace();
  const [mocks, collections] = await Promise.all([
    db.mockServer.findMany({
      where: { workspaceId: workspace.id },
      include: { collection: true, _count: { select: { hits: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    db.collection.findMany({
      where: { workspaceId: workspace.id },
      include: { requests: true, _count: { select: { requests: true } } },
      orderBy: { name: 'asc' },
    }),
  ]);

  const mockBase = process.env.MOCK_BASE_DOMAIN ?? 'mock.falcon.local';

  return (
    <MocksView
      mockBase={mockBase}
      mocks={mocks.map((m) => ({
        id: m.id,
        name: m.name,
        subdomainSlug: m.subdomainSlug,
        collectionName: m.collection.name,
        hits: m._count.hits,
        createdAt: m.createdAt.toISOString(),
      }))}
      collections={collections.map((c) => ({
        id: c.id,
        name: c.name,
        requestCount: c._count.requests,
      }))}
    />
  );
}
