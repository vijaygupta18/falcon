// Shared TS types for Falcon. Single contract between proxy, web, CLI, SDK, workers.

import { z } from 'zod';

/* HTTP + protocols */
export const HTTP_METHODS = [
  'GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS',
  'COPY','LINK','UNLINK','PURGE','LOCK','UNLOCK','PROPFIND','VIEW',
] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];

export const PROTOCOLS = ['HTTP','GRAPHQL','GRPC','WEBSOCKET','MQTT','SOAP','SSE'] as const;
export type Protocol = (typeof PROTOCOLS)[number];

/* Auth (12 types) */
export const AUTH_TYPES = [
  'NONE','API_KEY','BEARER','BASIC','DIGEST','OAUTH1','OAUTH2',
  'HAWK','AWS_SIG_V4','NTLM','AKAMAI','ASAP','INHERIT',
] as const;
export type AuthType = (typeof AUTH_TYPES)[number];

const KeyValue = z.object({
  key: z.string(),
  value: z.string(),
  enabled: z.boolean().default(true),
  description: z.string().optional(),
});
export type KeyValue = z.infer<typeof KeyValue>;
export const KeyValueSchema = KeyValue;

export const AuthConfigSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('NONE') }),
  z.object({ type: z.literal('INHERIT') }),
  z.object({
    type: z.literal('API_KEY'),
    in: z.enum(['header', 'query']),
    key: z.string(),
    value: z.string(),
  }),
  z.object({ type: z.literal('BEARER'), token: z.string() }),
  z.object({ type: z.literal('BASIC'), username: z.string(), password: z.string() }),
  z.object({
    type: z.literal('DIGEST'),
    username: z.string(),
    password: z.string(),
    realm: z.string().optional(),
    nonce: z.string().optional(),
    qop: z.enum(['auth', 'auth-int']).optional(),
    algorithm: z.enum(['MD5', 'MD5-sess', 'SHA-256', 'SHA-256-sess']).optional(),
  }),
  z.object({
    type: z.literal('OAUTH1'),
    consumerKey: z.string(),
    consumerSecret: z.string(),
    token: z.string().optional(),
    tokenSecret: z.string().optional(),
    signatureMethod: z.enum(['HMAC-SHA1', 'HMAC-SHA256', 'PLAINTEXT', 'RSA-SHA1']).default('HMAC-SHA1'),
    addParamsToHeader: z.boolean().default(true),
  }),
  z.object({
    type: z.literal('OAUTH2'),
    grantType: z.enum([
      'AUTHORIZATION_CODE',
      'AUTHORIZATION_CODE_PKCE',
      'IMPLICIT',
      'PASSWORD',
      'CLIENT_CREDENTIALS',
      'DEVICE_CODE',
    ]),
    authUrl: z.string().url().optional(),
    tokenUrl: z.string().url(),
    clientId: z.string(),
    clientSecret: z.string().optional(),
    redirectUri: z.string().url().optional(),
    scope: z.string().optional(),
    audience: z.string().optional(),
    username: z.string().optional(),
    password: z.string().optional(),
    accessToken: z.string().optional(),
    refreshToken: z.string().optional(),
    expiresAt: z.number().int().optional(),
    pkceVerifier: z.string().optional(),
    sendIn: z.enum(['header', 'query', 'body']).default('header'),
  }),
  z.object({
    type: z.literal('HAWK'),
    authId: z.string(),
    authKey: z.string(),
    algorithm: z.enum(['sha1', 'sha256']).default('sha256'),
    user: z.string().optional(),
    nonce: z.string().optional(),
    ext: z.string().optional(),
    app: z.string().optional(),
    dlg: z.string().optional(),
    timestamp: z.string().optional(),
  }),
  z.object({
    type: z.literal('AWS_SIG_V4'),
    accessKey: z.string(),
    secretKey: z.string(),
    sessionToken: z.string().optional(),
    region: z.string(),
    service: z.string(),
  }),
  z.object({
    type: z.literal('NTLM'),
    username: z.string(),
    password: z.string(),
    domain: z.string().optional(),
    workstation: z.string().optional(),
  }),
  z.object({
    type: z.literal('AKAMAI'),
    accessToken: z.string(),
    clientToken: z.string(),
    clientSecret: z.string(),
    nonce: z.string().optional(),
    timestamp: z.string().optional(),
    baseUri: z.string().optional(),
    headersToSign: z.array(z.string()).optional(),
    maxBodySize: z.number().int().default(131072),
  }),
  z.object({
    type: z.literal('ASAP'),
    issuer: z.string(),
    subject: z.string().optional(),
    audience: z.string(),
    keyId: z.string(),
    privateKey: z.string(),
    algorithm: z.enum(['RS256', 'ES256']).default('RS256'),
    expiresIn: z.number().int().default(60),
    claims: z.record(z.unknown()).optional(),
  }),
]);
export type AuthConfig = z.infer<typeof AuthConfigSchema>;

/* Body */
export const BODY_KINDS = ['NONE','RAW','FORM_DATA','URLENCODED','BINARY','GRAPHQL'] as const;
export type BodyKind = (typeof BODY_KINDS)[number];

export const RequestBodySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('NONE') }),
  z.object({
    kind: z.literal('RAW'),
    language: z.enum(['json', 'xml', 'html', 'text', 'javascript']),
    text: z.string(),
  }),
  z.object({
    kind: z.literal('FORM_DATA'),
    parts: z.array(
      KeyValue.extend({
        kind: z.enum(['text', 'file']).default('text'),
        fileKey: z.string().optional(),
        contentType: z.string().optional(),
      }),
    ),
  }),
  z.object({ kind: z.literal('URLENCODED'), parts: z.array(KeyValue) }),
  z.object({
    kind: z.literal('BINARY'),
    fileKey: z.string(),
    contentType: z.string().optional(),
  }),
  z.object({
    kind: z.literal('GRAPHQL'),
    query: z.string(),
    variables: z.record(z.unknown()).optional(),
    operationName: z.string().optional(),
  }),
]);
export type RequestBody = z.infer<typeof RequestBodySchema>;

/* Settings */
export const RequestSettingsSchema = z.object({
  followRedirects: z.boolean().default(true),
  maxRedirects: z.number().int().min(0).max(20).default(10),
  sslVerify: z.boolean().default(true),
  timeoutMs: z.number().int().min(0).max(300_000).default(60_000),
  encoding: z.enum(['utf8', 'binary']).default('utf8'),
  proxy: z
    .object({
      host: z.string(),
      port: z.number().int(),
      auth: z.object({ username: z.string(), password: z.string() }).optional(),
    })
    .optional(),
  cookieJar: z.boolean().default(true),
  decompress: z.boolean().default(true),
});
export type RequestSettings = z.infer<typeof RequestSettingsSchema>;

/* Request descriptor (sent to proxy) */
export const RequestDescriptorSchema = z.object({
  id: z.string().optional(),
  protocol: z.enum(PROTOCOLS).default('HTTP'),
  method: z.enum(HTTP_METHODS).default('GET'),
  url: z.string(),
  headers: z.array(KeyValue).default([]),
  params: z.array(KeyValue).default([]),
  pathVars: z.array(KeyValue).default([]),
  body: RequestBodySchema.default({ kind: 'NONE' }),
  auth: AuthConfigSchema.default({ type: 'NONE' }),
  settings: RequestSettingsSchema.default({}),
});
export type RequestDescriptor = z.infer<typeof RequestDescriptorSchema>;

/* Response */
export const TimingSchema = z.object({
  dnsMs: z.number().optional(),
  tcpMs: z.number().optional(),
  tlsMs: z.number().optional(),
  ttfbMs: z.number().optional(),
  downloadMs: z.number().optional(),
  totalMs: z.number(),
});
export type Timing = z.infer<typeof TimingSchema>;

export const ResponseDescriptorSchema = z.object({
  status: z.number().int(),
  statusText: z.string().optional(),
  headers: z.array(KeyValue),
  cookies: z.array(z.record(z.unknown())).optional(),
  bodyKey: z.string().optional(),
  bodyText: z.string().optional(),
  bodyBytes: z.number().int().optional(),
  contentType: z.string().optional(),
  timing: TimingSchema,
  redirects: z.array(z.object({ status: z.number(), location: z.string() })).default([]),
});
export type ResponseDescriptor = z.infer<typeof ResponseDescriptorSchema>;

/* Test results + console */
export const TestResultSchema = z.object({
  name: z.string(),
  passed: z.boolean(),
  error: z.string().optional(),
  durationMs: z.number().optional(),
});
export type TestResult = z.infer<typeof TestResultSchema>;

export const ConsoleEntrySchema = z.object({
  level: z.enum(['log', 'info', 'warn', 'error']),
  message: z.string(),
  ts: z.number(),
});
export type ConsoleEntry = z.infer<typeof ConsoleEntrySchema>;

/* Variables / scopes */
export const VAR_SCOPES = ['LOCAL', 'DATA', 'ENVIRONMENT', 'COLLECTION', 'GLOBAL'] as const;
export type VarScope = (typeof VAR_SCOPES)[number];

export const VariableSchema = z.object({
  key: z.string(),
  value: z.string(),
  enabled: z.boolean().default(true),
  isSecret: z.boolean().default(false),
});
export type Variable = z.infer<typeof VariableSchema>;
