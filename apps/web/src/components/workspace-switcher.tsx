import { db } from '@falcon/db';
import { auth } from '@falcon/auth';
import { WorkspaceSwitcherClient } from './workspace-switcher-client';

export async function WorkspaceSwitcher() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const memberships = await db.workspaceMember.findMany({
    where: { userId: session.user.id },
    include: { workspace: { include: { org: true } } },
    orderBy: { workspace: { updatedAt: 'desc' } },
  });
  const workspaces = memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    org: m.workspace.org.name,
  }));
  const active = workspaces[0];
  return <WorkspaceSwitcherClient workspaces={workspaces} activeId={active?.id ?? ''} />;
}
