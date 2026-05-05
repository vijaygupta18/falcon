import type { FalconImportedCollection, FalconImportedFolder, FalconImportedLeafRequest } from './postman.js';
import type { RequestBody, RequestDescriptor } from '@falcon/types';

export async function fromOpenApi(spec: unknown): Promise<FalconImportedCollection> {
  // Lazy import to avoid pulling swagger-parser into every consumer.
  const { default: SwaggerParser } = await import('@apidevtools/swagger-parser');
  const dereffed: any = await SwaggerParser.dereference(spec as any);

  const baseUrl: string =
    Array.isArray(dereffed.servers) && dereffed.servers[0]?.url ? dereffed.servers[0].url : '';

  const folderByTag = new Map<string, FalconImportedFolder>();
  const orphan: FalconImportedLeafRequest[] = [];

  for (const [path, methods] of Object.entries<any>(dereffed.paths ?? {})) {
    for (const [method, op] of Object.entries<any>(methods)) {
      if (!['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(method)) continue;
      const tag: string | undefined = op.tags?.[0];
      const leaf: FalconImportedLeafRequest = {
        kind: 'request',
        name: op.summary ?? op.operationId ?? `${method.toUpperCase()} ${path}`,
        request: opToRequest(method, path, op, baseUrl),
      };
      if (tag) {
        let f = folderByTag.get(tag);
        if (!f) {
          f = { kind: 'folder', name: tag, children: [] };
          folderByTag.set(tag, f);
        }
        f.children.push(leaf);
      } else {
        orphan.push(leaf);
      }
    }
  }

  return {
    name: dereffed.info?.title ?? 'OpenAPI import',
    description: dereffed.info?.description,
    variables: (Array.isArray(dereffed.servers) ? dereffed.servers : []).map((s: any, i: number) => ({
      key: i === 0 ? 'baseUrl' : `baseUrl${i + 1}`,
      value: s.url,
    })),
    children: [...folderByTag.values(), ...orphan],
  };
}

function opToRequest(method: string, path: string, op: any, baseUrl: string): RequestDescriptor {
  const params = (op.parameters ?? []).filter((p: any) => p.in === 'query');
  const headers = (op.parameters ?? []).filter((p: any) => p.in === 'header');
  const pathVars = (op.parameters ?? []).filter((p: any) => p.in === 'path');

  let body: RequestBody = { kind: 'NONE' };
  const content = op.requestBody?.content;
  if (content?.['application/json']) {
    const example = content['application/json'].example ?? exampleFromSchema(content['application/json'].schema);
    body = { kind: 'RAW', language: 'json', text: JSON.stringify(example, null, 2) };
  } else if (content?.['application/x-www-form-urlencoded']) {
    body = {
      kind: 'URLENCODED',
      parts: Object.entries<any>(content['application/x-www-form-urlencoded'].schema?.properties ?? {}).map(
        ([k]) => ({ key: k, value: '', enabled: true }),
      ),
    };
  } else if (content?.['multipart/form-data']) {
    body = {
      kind: 'FORM_DATA',
      parts: Object.entries<any>(content['multipart/form-data'].schema?.properties ?? {}).map(([k, v]) => ({
        key: k,
        value: '',
        enabled: true,
        kind: v?.format === 'binary' ? ('file' as const) : ('text' as const),
      })),
    };
  }

  return {
    protocol: 'HTTP',
    method: method.toUpperCase() as RequestDescriptor['method'],
    url: `{{baseUrl}}${path}`,
    headers: headers.map((h: any) => ({ key: h.name, value: '', enabled: !!h.required })),
    params: params.map((p: any) => ({ key: p.name, value: '', enabled: !!p.required })),
    pathVars: pathVars.map((p: any) => ({ key: p.name, value: '', enabled: true })),
    body,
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
  };
}

function exampleFromSchema(s: any): unknown {
  if (!s) return null;
  if (s.example !== undefined) return s.example;
  if (s.examples?.length) return s.examples[0];
  if (s.type === 'object' && s.properties) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries<any>(s.properties)) out[k] = exampleFromSchema(v);
    return out;
  }
  if (s.type === 'array') return [exampleFromSchema(s.items)];
  if (s.type === 'integer' || s.type === 'number') return 0;
  if (s.type === 'boolean') return false;
  if (s.type === 'string') return s.format === 'date-time' ? new Date().toISOString() : '';
  return null;
}
