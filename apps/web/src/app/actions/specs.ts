'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace } from '@/lib/workspace';
import { fromOpenApi } from '@falcon/import';
import YAML from 'yaml';

export async function listSpecs() {
  const { workspace } = await getActiveWorkspace();
  return db.apiSpec.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function createSpec(name: string) {
  const { workspace } = await getActiveWorkspace();
  const s = await db.apiSpec.create({
    data: {
      workspaceId: workspace.id,
      name,
      type: 'OPENAPI',
      version: '1.0.0',
      source: STUB_OPENAPI,
      parsed: {},
    },
  });
  revalidatePath('/app/specs');
  return s;
}

export async function updateSpec(id: string, source: string) {
  const { workspace } = await getActiveWorkspace();
  await db.apiSpec.updateMany({
    where: { id, workspaceId: workspace.id },
    data: { source },
  });
  revalidatePath('/app/specs');
}

export async function deleteSpec(id: string) {
  const { workspace } = await getActiveWorkspace();
  await db.apiSpec.deleteMany({ where: { id, workspaceId: workspace.id } });
  revalidatePath('/app/specs');
}

export async function syncSpecToCollection(id: string) {
  const { workspace } = await getActiveWorkspace();
  const spec = await db.apiSpec.findFirst({ where: { id, workspaceId: workspace.id } });
  if (!spec) throw new Error('Spec not found');

  const parsed = parseSpec(spec.source);
  const imported = await fromOpenApi(parsed);

  // Find or create the linked collection.
  let link = await db.apiSpecLink.findFirst({ where: { apiSpecId: spec.id } });
  if (!link) {
    const collection = await db.collection.create({
      data: { workspaceId: workspace.id, name: imported.name },
    });
    link = await db.apiSpecLink.create({
      data: { apiSpecId: spec.id, collectionId: collection.id },
    });
  }

  // Wipe & rebuild — simplest sync. Future: surgical diff.
  await db.request.deleteMany({ where: { collectionId: link.collectionId } });
  await db.folder.deleteMany({ where: { collectionId: link.collectionId } });

  let order = 0;
  for (const node of imported.children) {
    if (node.kind === 'folder') {
      const folder = await db.folder.create({
        data: { collectionId: link.collectionId, name: node.name, order: order++ },
      });
      let inner = 0;
      for (const child of node.children) {
        if (child.kind === 'request') {
          await db.request.create({
            data: {
              collectionId: link.collectionId,
              folderId: folder.id,
              name: child.name,
              method: child.request.method,
              url: child.request.url,
              order: inner++,
              headers: child.request.headers,
              params: child.request.params,
              pathVars: child.request.pathVars ?? [],
              body: child.request.body,
              authConfig: child.request.auth as any,
              settings: child.request.settings,
            },
          });
        }
      }
    } else {
      await db.request.create({
        data: {
          collectionId: link.collectionId,
          name: node.name,
          method: node.request.method,
          url: node.request.url,
          order: order++,
          headers: node.request.headers,
          params: node.request.params,
          pathVars: node.request.pathVars ?? [],
          body: node.request.body,
          authConfig: node.request.auth as any,
          settings: node.request.settings,
        },
      });
    }
  }

  const requestCount = await db.request.count({ where: { collectionId: link.collectionId } });
  revalidatePath('/app');
  return { collectionId: link.collectionId, requestCount };
}

function parseSpec(source: string): unknown {
  const trimmed = source.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return JSON.parse(trimmed);
  return YAML.parse(trimmed);
}

const STUB_OPENAPI = `openapi: 3.0.3
info:
  title: My API
  version: 1.0.0
servers:
  - url: https://api.example.com
paths:
  /users:
    get:
      summary: List users
      responses:
        '200':
          description: ok
    post:
      summary: Create user
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                name: { type: string }
                email: { type: string }
      responses:
        '201':
          description: created
`;
