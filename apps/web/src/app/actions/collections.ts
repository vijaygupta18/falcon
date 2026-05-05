'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace } from '@/lib/workspace';

export async function listCollections() {
  const { workspace } = await getActiveWorkspace();
  return db.collection.findMany({
    where: { workspaceId: workspace.id },
    include: {
      folders: { orderBy: { order: 'asc' } },
      requests: { orderBy: { order: 'asc' } },
    },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function createCollection(name: string, description?: string) {
  const { workspace } = await getActiveWorkspace();
  const c = await db.collection.create({
    data: { workspaceId: workspace.id, name, description },
  });
  revalidatePath('/app');
  return c;
}

export async function renameCollection(id: string, name: string) {
  const { workspace } = await getActiveWorkspace();
  await db.collection.updateMany({
    where: { id, workspaceId: workspace.id },
    data: { name },
  });
  revalidatePath('/app');
}

export async function deleteCollection(id: string) {
  const { workspace } = await getActiveWorkspace();
  await db.collection.deleteMany({ where: { id, workspaceId: workspace.id } });
  revalidatePath('/app');
}

export async function createFolder(collectionId: string, name: string, parentFolderId?: string) {
  const { workspace } = await getActiveWorkspace();
  const c = await db.collection.findFirst({ where: { id: collectionId, workspaceId: workspace.id } });
  if (!c) throw new Error('Collection not found');
  const order = await db.folder.count({ where: { collectionId, parentFolderId: parentFolderId ?? null } });
  const f = await db.folder.create({
    data: { collectionId, name, parentFolderId, order },
  });
  revalidatePath('/app');
  return f;
}

export interface SaveRequestInput {
  id?: string;
  collectionId: string;
  folderId?: string;
  name: string;
  protocol?: 'HTTP' | 'GRAPHQL' | 'GRPC' | 'WEBSOCKET' | 'MQTT' | 'SOAP' | 'SSE';
  method: string;
  url: string;
  headers: any;
  params: any;
  pathVars?: any;
  body: any;
  authConfig?: any;
  settings?: any;
  preRequestScript?: string;
  testScript?: string;
}

export async function saveRequest(input: SaveRequestInput) {
  const { workspace } = await getActiveWorkspace();
  const c = await db.collection.findFirst({
    where: { id: input.collectionId, workspaceId: workspace.id },
  });
  if (!c) throw new Error('Collection not found');

  let request;
  if (input.id) {
    request = await db.request.update({
      where: { id: input.id },
      data: {
        collectionId: input.collectionId,
        folderId: input.folderId ?? null,
        name: input.name,
        protocol: input.protocol ?? 'HTTP',
        method: input.method,
        url: input.url,
        headers: input.headers,
        params: input.params,
        pathVars: input.pathVars ?? [],
        body: input.body,
        authConfig: input.authConfig ?? null,
        settings: input.settings ?? {},
      },
    });
  } else {
    const order = await db.request.count({
      where: { collectionId: input.collectionId, folderId: input.folderId ?? null },
    });
    request = await db.request.create({
      data: {
        collectionId: input.collectionId,
        folderId: input.folderId,
        name: input.name,
        protocol: input.protocol ?? 'HTTP',
        method: input.method,
        url: input.url,
        order,
        headers: input.headers,
        params: input.params,
        pathVars: input.pathVars ?? [],
        body: input.body,
        authConfig: input.authConfig ?? null,
        settings: input.settings ?? {},
      },
    });
  }

  // Persist scripts on the request.
  if (input.preRequestScript !== undefined) {
    await db.preRequestScript.upsert({
      where: { ownerType_ownerId: { ownerType: 'REQUEST', ownerId: request.id } },
      update: { code: input.preRequestScript },
      create: { ownerType: 'REQUEST', ownerId: request.id, code: input.preRequestScript },
    });
  }
  if (input.testScript !== undefined) {
    await db.testScript.upsert({
      where: { ownerType_ownerId: { ownerType: 'REQUEST', ownerId: request.id } },
      update: { code: input.testScript },
      create: { ownerType: 'REQUEST', ownerId: request.id, code: input.testScript },
    });
  }

  revalidatePath('/app');
  return request;
}

export async function getRequest(id: string) {
  const { workspace } = await getActiveWorkspace();
  const r = await db.request.findFirst({
    where: { id, collection: { workspaceId: workspace.id } },
  });
  if (!r) return null;
  const [pre, test] = await Promise.all([
    db.preRequestScript.findUnique({
      where: { ownerType_ownerId: { ownerType: 'REQUEST', ownerId: id } },
    }),
    db.testScript.findUnique({
      where: { ownerType_ownerId: { ownerType: 'REQUEST', ownerId: id } },
    }),
  ]);
  return { ...r, preRequestScript: pre?.code ?? '', testScript: test?.code ?? '' };
}

export async function deleteRequest(id: string) {
  const { workspace } = await getActiveWorkspace();
  await db.request.deleteMany({
    where: { id, collection: { workspaceId: workspace.id } },
  });
  revalidatePath('/app');
}

export async function deleteFolder(id: string) {
  const { workspace } = await getActiveWorkspace();
  await db.folder.deleteMany({
    where: { id, collection: { workspaceId: workspace.id } },
  });
  revalidatePath('/app');
}

export async function renameFolder(id: string, name: string) {
  const { workspace } = await getActiveWorkspace();
  await db.folder.updateMany({
    where: { id, collection: { workspaceId: workspace.id } },
    data: { name },
  });
  revalidatePath('/app');
}

export async function renameRequest(id: string, name: string) {
  const { workspace } = await getActiveWorkspace();
  await db.request.updateMany({
    where: { id, collection: { workspaceId: workspace.id } },
    data: { name },
  });
  revalidatePath('/app');
}
