'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace } from '@/lib/workspace';
import { randomBytes } from 'node:crypto';

export async function createMock(input: { name: string; collectionId: string }) {
  const { workspace } = await getActiveWorkspace();
  const c = await db.collection.findFirst({
    where: { id: input.collectionId, workspaceId: workspace.id },
  });
  if (!c) throw new Error('Collection not found');

  const slug = `${slugify(input.name)}-${randomBytes(3).toString('hex')}`;
  const mock = await db.mockServer.create({
    data: {
      workspaceId: workspace.id,
      collectionId: input.collectionId,
      name: input.name,
      subdomainSlug: slug,
      isPublic: false,
    },
  });
  revalidatePath('/app/mocks');
  return mock;
}

export async function deleteMock(id: string) {
  const { workspace } = await getActiveWorkspace();
  await db.mockServer.deleteMany({ where: { id, workspaceId: workspace.id } });
  revalidatePath('/app/mocks');
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 30);
}
