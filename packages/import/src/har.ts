import type { FalconImportedCollection, FalconImportedLeafRequest } from './postman.js';
import type { RequestBody, RequestDescriptor } from '@falcon/types';

interface HarEntry {
  request: {
    method: string;
    url: string;
    headers: Array<{ name: string; value: string }>;
    queryString?: Array<{ name: string; value: string }>;
    postData?: { mimeType?: string; text?: string; params?: Array<{ name: string; value: string; fileName?: string }> };
  };
}

interface HarLog {
  log: { entries: HarEntry[] };
}

export function fromHar(json: unknown): FalconImportedCollection {
  const har = json as HarLog;
  const children: FalconImportedLeafRequest[] = har.log.entries.map((e, i) => ({
    kind: 'request',
    name: `${e.request.method} ${shortName(e.request.url)} #${i + 1}`,
    request: harToRequest(e),
  }));
  return { name: 'HAR import', variables: [], children };
}

function harToRequest(e: HarEntry): RequestDescriptor {
  const r = e.request;
  let body: RequestBody = { kind: 'NONE' };
  if (r.postData?.text) {
    const lang = r.postData.mimeType?.includes('json')
      ? 'json'
      : r.postData.mimeType?.includes('xml')
        ? 'xml'
        : 'text';
    body = { kind: 'RAW', language: lang as any, text: r.postData.text };
  } else if (r.postData?.params) {
    body = {
      kind: 'URLENCODED',
      parts: r.postData.params.map((p) => ({ key: p.name, value: p.value, enabled: true })),
    };
  }
  return {
    protocol: 'HTTP',
    method: r.method as RequestDescriptor['method'],
    url: r.url.split('?')[0]!,
    headers: r.headers.map((h) => ({ key: h.name, value: h.value, enabled: true })),
    params: (r.queryString ?? []).map((q) => ({ key: q.name, value: q.value, enabled: true })),
    pathVars: [],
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

function shortName(u: string): string {
  try {
    const url = new URL(u);
    return url.pathname || url.host;
  } catch {
    return u;
  }
}
