import { auth } from '@falcon/auth';
import { db } from '@falcon/db';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';

const WS_COOKIE = 'falcon-active-workspace';

/** Returns the user's active workspace — cookie first, then most-recently-updated. */
export async function getActiveWorkspace() {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');

  const jar = await cookies();
  const cookieId = jar.get(WS_COOKIE)?.value;

  if (cookieId) {
    const m = await db.workspaceMember.findFirst({
      where: { workspaceId: cookieId, userId: session.user.id },
      include: { workspace: { include: { org: true } } },
    });
    if (m) return { user: session.user, workspace: m.workspace };
    // cookie stale — fall through and clear at first opportunity
  }

  const m = await db.workspaceMember.findFirst({
    where: { userId: session.user.id },
    orderBy: { workspace: { updatedAt: 'desc' } },
    include: { workspace: { include: { org: true } } },
  });
  if (!m) {
    const org = await db.organization.create({
      data: {
        name: `${session.user.email ?? 'My'} org`,
        slug: `org-${Math.random().toString(36).slice(2, 8)}`,
        members: { create: { userId: session.user.id, role: 'OWNER' } },
        workspaces: {
          create: {
            name: 'Personal',
            slug: 'personal',
            visibility: 'PRIVATE',
            members: { create: { userId: session.user.id, role: 'OWNER' } },
            globals: { create: { vars: {} } },
          },
        },
      },
      include: { workspaces: true },
    });
    return { user: session.user, workspace: { ...org.workspaces[0]!, org } };
  }
  return { user: session.user, workspace: m.workspace };
}

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');
  return session.user;
}

export const ACTIVE_WORKSPACE_COOKIE = WS_COOKIE;
