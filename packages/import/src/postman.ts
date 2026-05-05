import type { AuthConfig, RequestBody, RequestDescriptor } from '@falcon/types';

interface PmCollection {
  info: { name: string; description?: string; schema?: string };
  item: PmItem[];
  variable?: PmVariable[];
  auth?: PmAuth;
}

interface PmItem {
  name: string;
  item?: PmItem[];
  request?: PmRequest;
  response?: unknown[];
  event?: PmEvent[];
}

interface PmEvent {
  listen: 'prerequest' | 'test';
  script: { exec: string[] | string; type?: string };
}

interface PmRequest {
  method?: string;
  url?: string | { raw?: string; query?: PmKv[]; variable?: PmKv[] };
  header?: PmKv[];
  body?: PmBody;
  auth?: PmAuth;
  description?: string;
}

interface PmKv {
  key?: string;
  value?: string | number | boolean;
  disabled?: boolean;
  description?: string;
  type?: string;
}

interface PmVariable extends PmKv {}

type PmBody =
  | { mode: 'raw'; raw?: string; options?: { raw?: { language?: string } } }
  | { mode: 'urlencoded'; urlencoded?: PmKv[] }
  | { mode: 'formdata'; formdata?: Array<PmKv & { type?: 'text' | 'file'; src?: string }> }
  | { mode: 'file'; file?: { src?: string } }
  | { mode: 'graphql'; graphql?: { query?: string; variables?: string } };

interface PmAuth {
  type:
    | 'noauth'
    | 'basic'
    | 'bearer'
    | 'apikey'
    | 'digest'
    | 'oauth1'
    | 'oauth2'
    | 'hawk'
    | 'awsv4'
    | 'ntlm'
    | 'edgegrid'
    | 'asap';
  basic?: PmKv[];
  bearer?: PmKv[];
  apikey?: PmKv[];
  digest?: PmKv[];
  oauth1?: PmKv[];
  oauth2?: PmKv[];
  hawk?: PmKv[];
  awsv4?: PmKv[];
  ntlm?: PmKv[];
  edgegrid?: PmKv[];
  asap?: PmKv[];
}

export interface FalconImportedRequest {
  name: string;
  request: RequestDescriptor;
  preRequestScript?: string;
  testScript?: string;
}

export interface FalconImportedFolder {
  kind: 'folder';
  name: string;
  children: Array<FalconImportedFolder | FalconImportedLeafRequest>;
  preRequestScript?: string;
  testScript?: string;
  auth?: AuthConfig;
}

export interface FalconImportedLeafRequest {
  kind: 'request';
  name: string;
  request: RequestDescriptor;
  preRequestScript?: string;
  testScript?: string;
}

export interface FalconImportedCollection {
  name: string;
  description?: string;
  variables: Array<{ key: string; value: string }>;
  auth?: AuthConfig;
  preRequestScript?: string;
  testScript?: string;
  children: Array<FalconImportedFolder | FalconImportedLeafRequest>;
}

export function fromPostman(json: unknown): FalconImportedCollection {
  const c = json as PmCollection;
  if (!c?.info?.schema?.includes('collection/v2.1')) {
    // We accept v2.0 too — same shape mostly.
  }
  const events = collectEvents(c as unknown as { event?: PmEvent[] });
  return {
    name: c.info.name,
    description: c.info.description,
    variables: (c.variable ?? []).map((v) => ({ key: v.key ?? '', value: String(v.value ?? '') })),
    auth: convertAuth(c.auth),
    preRequestScript: events.pre,
    testScript: events.test,
    children: c.item.map(convertItem),
  };
}

function collectEvents(node: { event?: PmEvent[] }): { pre?: string; test?: string } {
  const out: { pre?: string; test?: string } = {};
  for (const e of node.event ?? []) {
    const code = Array.isArray(e.script.exec) ? e.script.exec.join('\n') : e.script.exec ?? '';
    if (e.listen === 'prerequest') out.pre = code;
    if (e.listen === 'test') out.test = code;
  }
  return out;
}

function convertItem(item: PmItem): FalconImportedFolder | FalconImportedLeafRequest {
  if (item.item) {
    const ev = collectEvents(item);
    return {
      kind: 'folder',
      name: item.name,
      children: item.item.map(convertItem),
      preRequestScript: ev.pre,
      testScript: ev.test,
    };
  }
  const ev = collectEvents(item);
  return {
    kind: 'request',
    name: item.name,
    request: convertRequest(item.request ?? {}),
    preRequestScript: ev.pre,
    testScript: ev.test,
  };
}

function convertRequest(r: PmRequest): RequestDescriptor {
  const url = typeof r.url === 'string' ? r.url : r.url?.raw ?? '';
  const params =
    typeof r.url === 'object' && r.url?.query
      ? r.url.query.map((q) => ({
          key: q.key ?? '',
          value: String(q.value ?? ''),
          enabled: !q.disabled,
          description: q.description,
        }))
      : [];
  const pathVars =
    typeof r.url === 'object' && r.url?.variable
      ? r.url.variable.map((v) => ({
          key: v.key ?? '',
          value: String(v.value ?? ''),
          enabled: !v.disabled,
        }))
      : [];

  return {
    protocol: 'HTTP',
    method: (r.method ?? 'GET') as RequestDescriptor['method'],
    url: stripQuery(url),
    headers: (r.header ?? []).map((h) => ({
      key: h.key ?? '',
      value: String(h.value ?? ''),
      enabled: !h.disabled,
      description: h.description,
    })),
    params,
    pathVars,
    body: convertBody(r.body),
    auth: convertAuth(r.auth) ?? { type: 'NONE' },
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

function stripQuery(u: string): string {
  const i = u.indexOf('?');
  return i >= 0 ? u.slice(0, i) : u;
}

function convertBody(b: PmBody | undefined): RequestBody {
  if (!b) return { kind: 'NONE' };
  if (b.mode === 'raw') {
    const lang = b.options?.raw?.language ?? 'text';
    return {
      kind: 'RAW',
      language: ['json', 'xml', 'html', 'text', 'javascript'].includes(lang)
        ? (lang as 'json' | 'xml' | 'html' | 'text' | 'javascript')
        : 'text',
      text: b.raw ?? '',
    };
  }
  if (b.mode === 'urlencoded') {
    return {
      kind: 'URLENCODED',
      parts: (b.urlencoded ?? []).map((p) => ({
        key: p.key ?? '',
        value: String(p.value ?? ''),
        enabled: !p.disabled,
      })),
    };
  }
  if (b.mode === 'formdata') {
    return {
      kind: 'FORM_DATA',
      parts: (b.formdata ?? []).map((p) => ({
        key: p.key ?? '',
        value: String(p.value ?? p.src ?? ''),
        enabled: !p.disabled,
        kind: p.type === 'file' ? 'file' : 'text',
        ...(p.type === 'file' && p.src ? { fileKey: p.src } : {}),
      })),
    };
  }
  if (b.mode === 'file') {
    return { kind: 'BINARY', fileKey: b.file?.src ?? '' };
  }
  if (b.mode === 'graphql') {
    return {
      kind: 'GRAPHQL',
      query: b.graphql?.query ?? '',
      variables: b.graphql?.variables ? safeJson(b.graphql.variables) : undefined,
    };
  }
  return { kind: 'NONE' };
}

function safeJson(s: string): Record<string, unknown> | undefined {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}

function convertAuth(a: PmAuth | undefined): AuthConfig | undefined {
  if (!a) return undefined;
  const kv = (arr?: PmKv[]) =>
    Object.fromEntries((arr ?? []).map((k) => [k.key ?? '', String(k.value ?? '')]));
  switch (a.type) {
    case 'noauth':
      return { type: 'NONE' };
    case 'basic': {
      const m = kv(a.basic);
      return { type: 'BASIC', username: m.username ?? '', password: m.password ?? '' };
    }
    case 'bearer': {
      const m = kv(a.bearer);
      return { type: 'BEARER', token: m.token ?? '' };
    }
    case 'apikey': {
      const m = kv(a.apikey);
      return {
        type: 'API_KEY',
        in: (m['in'] === 'query' ? 'query' : 'header') as 'header' | 'query',
        key: m.key ?? '',
        value: m.value ?? '',
      };
    }
    case 'digest': {
      const m = kv(a.digest);
      return {
        type: 'DIGEST',
        username: m.username ?? '',
        password: m.password ?? '',
        realm: m.realm,
        nonce: m.nonce,
      };
    }
    case 'oauth2': {
      const m = kv(a.oauth2);
      return {
        type: 'OAUTH2',
        grantType: 'CLIENT_CREDENTIALS',
        tokenUrl: m.accessTokenUrl ?? 'https://example.com/token',
        clientId: m.clientId ?? '',
        clientSecret: m.clientSecret,
        scope: m.scope,
        accessToken: m.accessToken,
        sendIn: 'header',
      };
    }
    case 'awsv4': {
      const m = kv(a.awsv4);
      return {
        type: 'AWS_SIG_V4',
        accessKey: m.accessKey ?? '',
        secretKey: m.secretKey ?? '',
        sessionToken: m.sessionToken,
        region: m.region ?? 'us-east-1',
        service: m.service ?? '',
      };
    }
    case 'ntlm': {
      const m = kv(a.ntlm);
      return {
        type: 'NTLM',
        username: m.username ?? '',
        password: m.password ?? '',
        domain: m.domain,
        workstation: m.workstation,
      };
    }
    case 'edgegrid': {
      const m = kv(a.edgegrid);
      return {
        type: 'AKAMAI',
        accessToken: m.accessToken ?? '',
        clientToken: m.clientToken ?? '',
        clientSecret: m.clientSecret ?? '',
        nonce: m.nonce,
        timestamp: m.timestamp,
        baseUri: m.baseURI,
      };
    }
    case 'asap': {
      const m = kv(a.asap);
      return {
        type: 'ASAP',
        issuer: m.iss ?? '',
        subject: m.sub,
        audience: m.aud ?? '',
        keyId: m.kid ?? '',
        privateKey: m.privateKey ?? '',
      };
    }
    case 'hawk': {
      const m = kv(a.hawk);
      return {
        type: 'HAWK',
        authId: m.authId ?? '',
        authKey: m.authKey ?? '',
        algorithm: (m.algorithm === 'sha1' ? 'sha1' : 'sha256') as 'sha1' | 'sha256',
        nonce: m.nonce,
        ext: m.ext,
        app: m.app,
        dlg: m.dlg,
        timestamp: m.timestamp,
      };
    }
    default:
      return { type: 'NONE' };
  }
}
