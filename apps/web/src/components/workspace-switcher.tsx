import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { WorkspaceSwitcherClient } from './workspace-switcher-client';

export async function WorkspaceSwitcher() {
  const { user, workspace: active } = await getActiveWorkspace();
  const memberships = await db.workspaceMember.findMany({
    where: { userId: user.id },
    include: { workspace: { include: { org: true } } },
    orderBy: { workspace: { updatedAt: 'desc' } },
  });
  const workspaces = memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    org: m.workspace.org.name,
  }));
  return <WorkspaceSwitcherClient workspaces={workspaces} activeId={active.id} />;
}
