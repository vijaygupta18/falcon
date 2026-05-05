'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { db } from '@falcon/db';
import { ACTIVE_WORKSPACE_COOKIE } from '@/lib/workspace';
import { requireUser } from '@/lib/workspace';

export async function switchWorkspace(workspaceId: string) {
  const me = await requireUser();
  const m = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: me.id } },
  });
  if (!m) throw new Error('Not a member of that workspace');
  const jar = await cookies();
  jar.set(ACTIVE_WORKSPACE_COOKIE, workspaceId, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath('/app');
}
