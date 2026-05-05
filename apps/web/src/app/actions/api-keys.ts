'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { createHash, randomBytes } from 'node:crypto';
import { getActiveWorkspace, requireUser } from '@/lib/workspace';

export async function listApiKeys() {
  const me = await requireUser();
  const keys = await db.apiKey.findMany({
    where: { userId: me.id },
    orderBy: { createdAt: 'desc' },
  });
  return keys.map((k) => ({
    id: k.id,
    name: k.name,
    lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
    expiresAt: k.expiresAt?.toISOString() ?? null,
    createdAt: k.createdAt.toISOString(),
  }));
}

export async function createApiKey(name: string): Promise<{ id: string; token: string }> {
  const me = await requireUser();
  const { workspace } = await getActiveWorkspace();
  const token = `flc_${randomBytes(28).toString('base64url')}`;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const ws = await db.workspace.findUnique({ where: { id: workspace.id } });
  const key = await db.apiKey.create({
    data: { userId: me.id, orgId: ws!.orgId, name, tokenHash },
  });
  revalidatePath('/app/settings');
  return { id: key.id, token };
}

export async function revokeApiKey(id: string) {
  const me = await requireUser();
  await db.apiKey.deleteMany({ where: { id, userId: me.id } });
  revalidatePath('/app/settings');
}
