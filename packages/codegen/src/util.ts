import type { KeyValue, RequestBody, RequestDescriptor } from '@falcon/types';

export function activeKVs(arr: KeyValue[] | undefined): KeyValue[] {
  return (arr ?? []).filter((kv) => kv.enabled !== false && kv.key);
}

export function buildUrl(req: RequestDescriptor): string {
  const params = activeKVs(req.params);
  if (params.length === 0) return req.url;
  const u = req.url.includes('?') ? req.url : `${req.url}?`;
  const sep = req.url.includes('?') && !req.url.endsWith('?') && !req.url.endsWith('&') ? '&' : '';
  return (
    u +
    sep +
    params
      .map((kv) => `${encodeURIComponent(kv.key)}=${encodeURIComponent(kv.value ?? '')}`)
      .join('&')
  );
}

export function bodyText(body: RequestBody | undefined): string | undefined {
  if (!body || body.kind === 'NONE') return undefined;
  if (body.kind === 'RAW') return body.text;
  if (body.kind === 'URLENCODED') {
    return activeKVs(body.parts)
      .map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value ?? '')}`)
      .join('&');
  }
  if (body.kind === 'GRAPHQL') {
    return JSON.stringify({ query: body.query, variables: body.variables, operationName: body.operationName });
  }
  return undefined;
}

export function contentTypeFor(body: RequestBody | undefined): string | undefined {
  if (!body || body.kind === 'NONE') return undefined;
  if (body.kind === 'RAW') {
    return {
      json: 'application/json',
      xml: 'application/xml',
      html: 'text/html',
      text: 'text/plain',
      javascript: 'application/javascript',
    }[body.language];
  }
  if (body.kind === 'URLENCODED') return 'application/x-www-form-urlencoded';
  if (body.kind === 'FORM_DATA') return 'multipart/form-data';
  if (body.kind === 'GRAPHQL') return 'application/json';
  if (body.kind === 'BINARY') return body.contentType ?? 'application/octet-stream';
  return undefined;
}

export function shellQuote(s: string): string {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

export function jsString(s: string): string {
  return JSON.stringify(s);
}

export function pyString(s: string): string {
  return JSON.stringify(s);
}

/** Build header tuple list with auth + content-type derived. */
export function effectiveHeaders(req: RequestDescriptor): KeyValue[] {
  const out: KeyValue[] = [...activeKVs(req.headers)];
  const ct = contentTypeFor(req.body);
  if (ct && !out.some((h) => h.key.toLowerCase() === 'content-type')) {
    out.push({ key: 'Content-Type', value: ct, enabled: true });
  }
  // auth → header (for the simple cases — full auth resolution lives in proxy)
  const a = req.auth;
  if (a?.type === 'BEARER') {
    out.push({ key: 'Authorization', value: `Bearer ${a.token}`, enabled: true });
  } else if (a?.type === 'BASIC') {
    const enc = Buffer.from(`${a.username}:${a.password}`).toString('base64');
    out.push({ key: 'Authorization', value: `Basic ${enc}`, enabled: true });
  } else if (a?.type === 'API_KEY' && a.in === 'header') {
    out.push({ key: a.key, value: a.value, enabled: true });
  }
  return out;
}
