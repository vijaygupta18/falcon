import type { FalconImportedCollection, FalconImportedFolder, FalconImportedLeafRequest } from './postman.js';

interface InsomniaResource {
  _id: string;
  _type: string;
  parentId?: string;
  name?: string;
  url?: string;
  method?: string;
  headers?: Array<{ name: string; value: string; disabled?: boolean }>;
  parameters?: Array<{ name: string; value: string; disabled?: boolean }>;
  body?: { mimeType?: string; text?: string; params?: Array<{ name: string; value: string }> };
  authentication?: any;
}

interface InsomniaExport {
  _type: 'export';
  __export_format: number;
  resources: InsomniaResource[];
}

export function fromInsomnia(json: unknown): FalconImportedCollection {
  const ex = json as InsomniaExport;
  const byParent = new Map<string, InsomniaResource[]>();
  for (const r of ex.resources) {
    if (!r.parentId) continue;
    const list = byParent.get(r.parentId) ?? [];
    list.push(r);
    byParent.set(r.parentId, list);
  }

  const wsRoot = ex.resources.find((r) => r._type === 'workspace');
  const rootKids = wsRoot ? byParent.get(wsRoot._id) ?? [] : ex.resources.filter((r) => !r.parentId || r.parentId === '__WORKSPACE_ID__');

  const walk = (r: InsomniaResource): FalconImportedFolder | FalconImportedLeafRequest | null => {
    if (r._type === 'request_group') {
      const kids = byParent.get(r._id) ?? [];
      return {
        kind: 'folder',
        name: r.name ?? 'Folder',
        children: kids.map(walk).filter((x): x is FalconImportedFolder | FalconImportedLeafRequest => !!x),
      };
    }
    if (r._type === 'request') {
      return {
        kind: 'request',
        name: r.name ?? 'Request',
        request: {
          protocol: 'HTTP',
          method: (r.method ?? 'GET') as any,
          url: r.url ?? '',
          headers: (r.headers ?? []).map((h) => ({
            key: h.name,
            value: h.value,
            enabled: !h.disabled,
          })),
          params: (r.parameters ?? []).map((p) => ({
            key: p.name,
            value: p.value,
            enabled: !p.disabled,
          })),
          pathVars: [],
          body:
            r.body?.text != null
              ? {
                  kind: 'RAW',
                  language: r.body.mimeType?.includes('json') ? 'json' : 'text',
                  text: r.body.text,
                }
              : { kind: 'NONE' },
          auth: { type: 'NONE' },
          settings: {
            followRedirects: true,
            maxRedirects: 10,
            sslVerify: true,
            timeoutMs: 60_000,
            encoding: 'utf8',
            cookieJar: true,
            decompress: true,
          },
        },
      };
    }
    return null;
  };

  return {
    name: wsRoot?.name ?? 'Imported',
    variables: [],
    children: rootKids
      .map(walk)
      .filter((x): x is FalconImportedFolder | FalconImportedLeafRequest => !!x),
  };
}
