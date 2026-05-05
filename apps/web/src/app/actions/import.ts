'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@falcon/db';
import { fromCurl, fromPostman, fromInsomnia, fromOpenApi, fromHar } from '@falcon/import';
import type {
  FalconImportedCollection,
  FalconImportedFolder,
  FalconImportedLeafRequest,
} from '@falcon/import/postman';
import { getActiveWorkspace } from '@/lib/workspace';
import YAML from 'yaml';

type ImportKind = 'auto' | 'postman' | 'insomnia' | 'openapi' | 'har' | 'curl';

export async function importBlob({ kind, text }: { kind: ImportKind; text: string }) {
  const detected = kind === 'auto' ? detect(text) : kind;
  let imported: FalconImportedCollection;

  if (detected === 'curl') {
    const req = fromCurl(text.trim());
    imported = {
      name: 'Imported from curl',
      variables: [],
      children: [{ kind: 'request', name: 'Imported request', request: req }],
    };
  } else if (detected === 'postman') {
    imported = fromPostman(parseJsonOrYaml(text));
  } else if (detected === 'insomnia') {
    imported = fromInsomnia(parseJsonOrYaml(text));
  } else if (detected === 'openapi') {
    imported = await fromOpenApi(parseJsonOrYaml(text));
  } else if (detected === 'har') {
    imported = fromHar(parseJsonOrYaml(text));
  } else {
    throw new Error(`Could not detect import format`);
  }

  const { workspace } = await getActiveWorkspace();
  const collection = await db.collection.create({
    data: {
      workspaceId: workspace.id,
      name: imported.name,
      description: imported.description,
    },
  });

  // Save variables to a fresh environment named after the collection (when present).
  if (imported.variables.length) {
    const vars: Record<string, string> = {};
    for (const v of imported.variables) vars[v.key] = v.value;
    await db.environment.create({
      data: { workspaceId: workspace.id, name: `${imported.name} env`, vars },
    });
  }

  await persistChildren(imported.children, collection.id, undefined);
  revalidatePath('/app');
  return { collectionId: collection.id, name: collection.name };
}

async function persistChildren(
  children: Array<FalconImportedFolder | FalconImportedLeafRequest>,
  collectionId: string,
  parentFolderId: string | undefined,
) {
  let order = 0;
  for (const node of children) {
    if (node.kind === 'folder') {
      const folder = await db.folder.create({
        data: { collectionId, name: node.name, parentFolderId, order: order++ },
      });
      await persistChildren(node.children, collectionId, folder.id);
    } else {
      const r = await db.request.create({
        data: {
          collectionId,
          folderId: parentFolderId,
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
      if (node.preRequestScript) {
        await db.preRequestScript.create({
          data: { ownerType: 'REQUEST', ownerId: r.id, code: node.preRequestScript },
        });
      }
      if (node.testScript) {
        await db.testScript.create({
          data: { ownerType: 'REQUEST', ownerId: r.id, code: node.testScript },
        });
      }
    }
  }
}

function parseJsonOrYaml(s: string): unknown {
  const trimmed = s.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return JSON.parse(trimmed);
  return YAML.parse(trimmed);
}

function detect(text: string): ImportKind {
  const trimmed = text.trim();
  if (trimmed.startsWith('curl ')) return 'curl';
  let parsed: any;
  try {
    parsed = parseJsonOrYaml(trimmed);
  } catch {
    return 'auto';
  }
  if (parsed?.info?.schema?.includes('postman')) return 'postman';
  if (parsed?.__export_format && parsed?.resources) return 'insomnia';
  if (parsed?.openapi || parsed?.swagger) return 'openapi';
  if (parsed?.log?.entries) return 'har';
  return 'auto';
}
