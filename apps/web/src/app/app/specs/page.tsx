import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { SpecsView } from './view';

export default async function SpecsPage() {
  const { workspace } = await getActiveWorkspace();
  const specs = await db.apiSpec.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { updatedAt: 'desc' },
  });
  return (
    <SpecsView
      specs={specs.map((s) => ({
        id: s.id,
        name: s.name,
        type: s.type,
        version: s.version,
        source: s.source,
        updatedAt: s.updatedAt.toISOString(),
      }))}
    />
  );
}
