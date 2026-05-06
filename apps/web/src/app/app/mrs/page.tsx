import { listMergeRequests } from '@/app/actions/forks';
import { MrsView } from './view';

export default async function MrsPage() {
  const mrs = await listMergeRequests();
  return (
    <MrsView
      mrs={mrs.map((m) => ({
        id: m.id,
        title: m.title,
        status: m.status,
        sourceId: m.sourceCollectionId,
        sourceName: m.source.name,
        targetId: m.targetCollectionId,
        targetName: m.target.name,
        openedBy: m.openedBy.name ?? m.openedBy.email ?? '—',
        diff: m.diff as { added: string[]; removed: string[] },
        createdAt: m.createdAt.toISOString(),
      }))}
    />
  );
}
