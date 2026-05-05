'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/workspace';
import { randomBytes } from 'node:crypto';

export async function createWorkspace(name: string) {
  const me = await requireUser();
  // Pick the user's first org, or create a new one.
  let orgMember = await db.orgMember.findFirst({
    where: { userId: me.id },
    orderBy: { createdAt: 'asc' },
  });
  if (!orgMember) {
    const org = await db.organization.create({
      data: {
        name: `${me.email ?? 'My'} org`,
        slug: `org-${randomBytes(3).toString('hex')}`,
        members: { create: { userId: me.id, role: 'OWNER' } },
      },
    });
    orgMember = { id: '', orgId: org.id, userId: me.id, role: 'OWNER' as const, createdAt: new Date() };
  }
  const slug = slugify(name);
  const ws = await db.workspace.create({
    data: {
      orgId: orgMember.orgId,
      name,
      slug: `${slug}-${randomBytes(2).toString('hex')}`,
      visibility: 'PRIVATE',
      members: { create: { userId: me.id, role: 'OWNER' } },
      globals: { create: { vars: {} } },
    },
  });
  revalidatePath('/app');
  return ws;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 30);
}
