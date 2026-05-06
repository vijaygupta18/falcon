'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace, requireUser } from '@/lib/workspace';

export async function forkCollection(sourceId: string) {
  const me = await requireUser();
  const { workspace } = await getActiveWorkspace();
  const src = await db.collection.findFirst({
    where: { id: sourceId, workspace: { members: { some: { userId: me.id } } } },
    include: {
      folders: { orderBy: { order: 'asc' } },
      requests: { orderBy: { order: 'asc' } },
    },
  });
  if (!src) throw new Error('Collection not found');

  const fork = await db.collection.create({
    data: {
      workspaceId: workspace.id,
      name: `${src.name} (fork)`,
      description: src.description,
      parentForkId: src.id,
    },
  });
  await db.fork.create({
    data: { sourceCollectionId: src.id, targetCollectionId: fork.id, byUserId: me.id },
  });

  // Map old folder ids → new.
  const folderMap = new Map<string, string>();
  // Insert in topological order (parents first).
  const sorted = [...src.folders].sort((a, b) => {
    if (!a.parentFolderId && b.parentFolderId) return -1;
    if (a.parentFolderId && !b.parentFolderId) return 1;
    return 0;
  });
  for (const f of sorted) {
    const newFolder = await db.folder.create({
      data: {
        collectionId: fork.id,
        name: f.name,
        order: f.order,
        parentFolderId: f.parentFolderId ? folderMap.get(f.parentFolderId) ?? null : null,
        authConfig: f.authConfig as any,
      },
    });
    folderMap.set(f.id, newFolder.id);
  }
  for (const r of src.requests) {
    await db.request.create({
      data: {
        collectionId: fork.id,
        folderId: r.folderId ? folderMap.get(r.folderId) ?? null : null,
        name: r.name,
        protocol: r.protocol,
        method: r.method,
        url: r.url,
        order: r.order,
        headers: r.headers as any,
        params: r.params as any,
        pathVars: r.pathVars as any,
        body: r.body as any,
        authConfig: r.authConfig as any,
        settings: r.settings as any,
      },
    });
  }
  revalidatePath('/app');
  return fork;
}

export async function openMergeRequest(input: {
  sourceCollectionId: string;
  targetCollectionId: string;
  title: string;
  body?: string;
}) {
  const me = await requireUser();
  // Compute a tiny diff: { added, removed, modified } request name lists.
  const [src, tgt] = await Promise.all([
    db.collection.findUnique({
      where: { id: input.sourceCollectionId },
      include: { requests: { select: { name: true, method: true, url: true } } },
    }),
    db.collection.findUnique({
      where: { id: input.targetCollectionId },
      include: { requests: { select: { name: true, method: true, url: true } } },
    }),
  ]);
  if (!src || !tgt) throw new Error('Collection not found');
  const tgtKeys = new Set(tgt.requests.map((r) => `${r.method} ${r.url}`));
  const srcKeys = new Set(src.requests.map((r) => `${r.method} ${r.url}`));
  const added = src.requests.filter((r) => !tgtKeys.has(`${r.method} ${r.url}`));
  const removed = tgt.requests.filter((r) => !srcKeys.has(`${r.method} ${r.url}`));
  const mr = await db.mergeRequest.create({
    data: {
      sourceCollectionId: input.sourceCollectionId,
      targetCollectionId: input.targetCollectionId,
      openedByUserId: me.id,
      title: input.title,
      body: input.body,
      diff: {
        added: added.map((r) => `${r.method} ${r.name}`),
        removed: removed.map((r) => `${r.method} ${r.name}`),
      },
      status: 'OPEN',
    },
  });
  revalidatePath('/app/mrs');
  return mr;
}

export async function listMergeRequests() {
  const { workspace } = await getActiveWorkspace();
  return db.mergeRequest.findMany({
    where: {
      OR: [
        { source: { workspaceId: workspace.id } },
        { target: { workspaceId: workspace.id } },
      ],
    },
    include: {
      source: { select: { id: true, name: true } },
      target: { select: { id: true, name: true } },
      openedBy: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function mergeRequest(id: string) {
  const me = await requireUser();
  const mr = await db.mergeRequest.findUnique({
    where: { id },
    include: {
      source: { include: { requests: true, folders: true } },
      target: true,
    },
  });
  if (!mr) throw new Error('Merge request not found');
  if (mr.status !== 'OPEN') throw new Error('Already closed');

  // Apply: replace target's contents with source's (simplest semantics).
  await db.request.deleteMany({ where: { collectionId: mr.targetCollectionId } });
  await db.folder.deleteMany({ where: { collectionId: mr.targetCollectionId } });
  const folderMap = new Map<string, string>();
  for (const f of mr.source.folders) {
    const newFolder = await db.folder.create({
      data: {
        collectionId: mr.targetCollectionId,
        name: f.name,
        order: f.order,
        parentFolderId: f.parentFolderId ? folderMap.get(f.parentFolderId) ?? null : null,
        authConfig: f.authConfig as any,
      },
    });
    folderMap.set(f.id, newFolder.id);
  }
  for (const r of mr.source.requests) {
    await db.request.create({
      data: {
        collectionId: mr.targetCollectionId,
        folderId: r.folderId ? folderMap.get(r.folderId) ?? null : null,
        name: r.name,
        protocol: r.protocol,
        method: r.method,
        url: r.url,
        order: r.order,
        headers: r.headers as any,
        params: r.params as any,
        pathVars: r.pathVars as any,
        body: r.body as any,
        authConfig: r.authConfig as any,
        settings: r.settings as any,
      },
    });
  }
  await db.mergeRequest.update({
    where: { id },
    data: { status: 'MERGED', updatedAt: new Date() },
  });
  revalidatePath('/app');
}

export async function closeMergeRequest(id: string) {
  await db.mergeRequest.update({ where: { id }, data: { status: 'CLOSED' } });
  revalidatePath('/app/mrs');
}
