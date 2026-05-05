import { auth } from '@falcon/auth';
import { db } from '@falcon/db';
import { redirect } from 'next/navigation';

/** Returns the current user's "active" workspace — for v1, the most recently updated one they're a member of. */
export async function getActiveWorkspace() {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');
  const m = await db.workspaceMember.findFirst({
    where: { userId: session.user.id },
    orderBy: { workspace: { updatedAt: 'desc' } },
    include: { workspace: { include: { org: true } } },
  });
  if (!m) {
    // Auto-provision an org+workspace for users that signed in but never got one.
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
