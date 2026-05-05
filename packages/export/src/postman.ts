import type { RequestDescriptor, AuthConfig, RequestBody } from '@falcon/types';

interface CollectionLike {
  name: string;
  description?: string;
  variables?: Array<{ key: string; value: string }>;
  auth?: AuthConfig;
  preRequestScript?: string;
  testScript?: string;
  children: Array<FolderLike | RequestLike>;
}

interface FolderLike {
  kind: 'folder';
  name: string;
  children: Array<FolderLike | RequestLike>;
  preRequestScript?: string;
  testScript?: string;
  auth?: AuthConfig;
}

interface RequestLike {
  kind: 'request';
  name: string;
  request: RequestDescriptor;
  preRequestScript?: string;
  testScript?: string;
}

export function toPostmanV21(c: CollectionLike): unknown {
  return {
    info: {
      name: c.name,
      description: c.description,
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    variable: (c.variables ?? []).map((v) => ({ key: v.key, value: v.value })),
    auth: authOut(c.auth),
    event: events(c.preRequestScript, c.testScript),
    item: c.children.map(itemOut),
  };
}

function itemOut(node: FolderLike | RequestLike): unknown {
  if (node.kind === 'folder') {
    return {
      name: node.name,
      auth: authOut(node.auth),
      event: events(node.preRequestScript, node.testScript),
      item: node.children.map(itemOut),
    };
  }
  const r = node.request;
  return {
    name: node.name,
    request: {
      method: r.method,
      url: { raw: r.url, query: r.params.map((p) => ({ key: p.key, value: p.value, disabled: !p.enabled })) },
      header: r.headers.map((h) => ({ key: h.key, value: h.value, disabled: !h.enabled })),
      body: bodyOut(r.body),
      auth: authOut(r.auth),
    },
    event: events(node.preRequestScript, node.testScript),
  };
}

function events(pre?: string, test?: string) {
  const out: any[] = [];
  if (pre) out.push({ listen: 'prerequest', script: { exec: pre.split('\n'), type: 'text/javascript' } });
  if (test) out.push({ listen: 'test', script: { exec: test.split('\n'), type: 'text/javascript' } });
  return out.length ? out : undefined;
}

function bodyOut(b: RequestBody) {
  if (!b || b.kind === 'NONE') return undefined;
  if (b.kind === 'RAW') return { mode: 'raw', raw: b.text, options: { raw: { language: b.language } } };
  if (b.kind === 'URLENCODED')
    return {
      mode: 'urlencoded',
      urlencoded: b.parts.map((p) => ({ key: p.key, value: p.value, disabled: !p.enabled })),
    };
  if (b.kind === 'FORM_DATA')
    return {
      mode: 'formdata',
      formdata: b.parts.map((p: any) => ({
        key: p.key,
        value: p.kind === 'file' ? p.fileKey : p.value,
        type: p.kind === 'file' ? 'file' : 'text',
        disabled: !p.enabled,
      })),
    };
  if (b.kind === 'BINARY') return { mode: 'file', file: { src: b.fileKey } };
  if (b.kind === 'GRAPHQL')
    return {
      mode: 'graphql',
      graphql: { query: b.query, variables: JSON.stringify(b.variables ?? {}) },
    };
  return undefined;
}

function authOut(a: AuthConfig | undefined): unknown {
  if (!a || a.type === 'NONE' || a.type === 'INHERIT') return undefined;
  const kv = (obj: Record<string, string | number | boolean | undefined>) =>
    Object.entries(obj)
      .filter(([, v]) => v !== undefined)
      .map(([key, value]) => ({ key, value: String(value), type: 'string' }));

  switch (a.type) {
    case 'BASIC':
      return { type: 'basic', basic: kv({ username: a.username, password: a.password }) };
    case 'BEARER':
      return { type: 'bearer', bearer: kv({ token: a.token }) };
    case 'API_KEY':
      return { type: 'apikey', apikey: kv({ key: a.key, value: a.value, in: a.in }) };
    case 'DIGEST':
      return {
        type: 'digest',
        digest: kv({ username: a.username, password: a.password, realm: a.realm, nonce: a.nonce }),
      };
    case 'OAUTH2':
      return {
        type: 'oauth2',
        oauth2: kv({
          accessTokenUrl: a.tokenUrl,
          clientId: a.clientId,
          clientSecret: a.clientSecret,
          scope: a.scope,
          accessToken: a.accessToken,
        }),
      };
    case 'AWS_SIG_V4':
      return {
        type: 'awsv4',
        awsv4: kv({
          accessKey: a.accessKey,
          secretKey: a.secretKey,
          sessionToken: a.sessionToken,
          region: a.region,
          service: a.service,
        }),
      };
    case 'NTLM':
      return {
        type: 'ntlm',
        ntlm: kv({ username: a.username, password: a.password, domain: a.domain, workstation: a.workstation }),
      };
    case 'HAWK':
      return {
        type: 'hawk',
        hawk: kv({ authId: a.authId, authKey: a.authKey, algorithm: a.algorithm }),
      };
    case 'AKAMAI':
      return {
        type: 'edgegrid',
        edgegrid: kv({
          accessToken: a.accessToken,
          clientToken: a.clientToken,
          clientSecret: a.clientSecret,
        }),
      };
    case 'ASAP':
      return {
        type: 'asap',
        asap: kv({
          iss: a.issuer,
          sub: a.subject,
          aud: a.audience,
          kid: a.keyId,
          privateKey: a.privateKey,
        }),
      };
    case 'OAUTH1':
      return {
        type: 'oauth1',
        oauth1: kv({ consumerKey: a.consumerKey, consumerSecret: a.consumerSecret, token: a.token, tokenSecret: a.tokenSecret }),
      };
  }
  return undefined;
}
