import { db } from '@falcon/db';
import { getActiveWorkspace, requireUser } from '@/lib/workspace';
import { CaptureView } from './view';

export default async function CapturePage() {
  const user = await requireUser();
  const { workspace } = await getActiveWorkspace();
  const sessions = await db.captureSession.findMany({
    where: { workspaceId: workspace.id, userId: user.id },
    include: { _count: { select: { captured: true } } },
    orderBy: { startedAt: 'desc' },
  });
  return (
    <CaptureView
      sessions={sessions.map((s) => ({
        id: s.id,
        mode: s.mode,
        status: s.status,
        captured: s._count.captured,
        startedAt: s.startedAt.toISOString(),
        stoppedAt: s.stoppedAt?.toISOString() ?? null,
      }))}
    />
  );
}
