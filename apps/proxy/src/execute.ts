import { request as undiciRequest, Agent, interceptors } from 'undici';
import { performance } from 'node:perf_hooks';
import { resolve as dnsResolve } from 'node:dns/promises';
import { isIP } from 'node:net';
import type { RequestDescriptor, ResponseDescriptor } from '@falcon/types';
import { applyAuth } from './auth/index';
import { buildBody } from './body';
import { interpolate } from '@falcon/templating';
import { isPrivateIp } from './ssrf';
import { buildType3, parseType2 } from './auth/ntlm-msg';

const baseDispatcher = new Agent({
  keepAliveTimeout: 30_000,
  connectTimeout: 10_000,
  pipelining: 1,
  allowH2: true,
});

const followingDispatcher = baseDispatcher.compose(
  interceptors.redirect({ maxRedirections: 10 }),
);

const ALLOW_PRIVATE = process.env.PROXY_ALLOW_PRIVATE === '1';

export async function execute(descriptor: RequestDescriptor): Promise<ResponseDescriptor> {
  const req = interpolate(descriptor, {});
  const url = buildUrl(req);
  const target = new URL(url);

  // SSRF guard
  await guardSsrf(target.hostname);

  const { body, contentType } = buildBody(req);

  const headers = new Map<string, string>();
  for (const h of req.headers ?? []) {
    if (h.enabled === false || !h.key) continue;
    headers.set(h.key.toLowerCase(), h.value);
  }
  if (contentType && !headers.has('content-type')) headers.set('content-type', contentType);

  await applyAuth(req, target, headers, body);

  const startTotal = performance.now();
  const ttfbStart = performance.now();

  let res = await undiciRequest(target, {
    method: req.method as any,
    headers: Object.fromEntries(headers),
    body: body ?? undefined,
    dispatcher: req.settings.followRedirects ? followingDispatcher : baseDispatcher,
    headersTimeout: req.settings.timeoutMs,
    bodyTimeout: req.settings.timeoutMs,
  });

  // Digest / NTLM challenge-response retry: if 401 with WWW-Authenticate,
  // parse the challenge, re-sign, retry once.
  if (res.statusCode === 401 && (req.auth?.type === 'DIGEST' || req.auth?.type === 'NTLM')) {
    const challenge = res.headers['www-authenticate'];
    const challengeStr = Array.isArray(challenge) ? challenge[0] : (challenge as string | undefined);
    if (challengeStr) {
      // Drain the original body to release the connection.
      await res.body.text();
      if (req.auth.type === 'DIGEST' && /digest/i.test(challengeStr)) {
        const parsed = parseDigestChallenge(challengeStr);
        const merged: any = { ...req.auth, ...parsed };
        await applyAuth({ ...req, auth: merged }, target, headers, body);
      }
      if (req.auth.type === 'NTLM' && /ntlm\s+/i.test(challengeStr)) {
        const b64 = challengeStr.replace(/^ntlm\s+/i, '').trim();
        try {
          const t2 = parseType2(Buffer.from(b64, 'base64'));
          const t3 = buildType3(
            t2,
            req.auth.username,
            req.auth.password,
            req.auth.domain ?? '',
            req.auth.workstation ?? '',
          );
          headers.set('authorization', `NTLM ${t3.toString('base64')}`);
        } catch {
          /* fall through with old header */
        }
      }
      res = await undiciRequest(target, {
        method: req.method as any,
        headers: Object.fromEntries(headers),
        body: body ?? undefined,
        dispatcher: req.settings.followRedirects ? followingDispatcher : baseDispatcher,
        headersTimeout: req.settings.timeoutMs,
        bodyTimeout: req.settings.timeoutMs,
      });
    }
  }

  const ttfb = performance.now() - ttfbStart;
  const bodyText = await res.body.text();
  const total = performance.now() - startTotal;

  const respHeaders: { key: string; value: string; enabled: true }[] = [];
  for (const [k, v] of Object.entries(res.headers)) {
    const value = Array.isArray(v) ? v.join(', ') : (v as string | undefined) ?? '';
    respHeaders.push({ key: k, value, enabled: true });
  }

  return {
    status: res.statusCode,
    statusText: '',
    headers: respHeaders,
    bodyText,
    bodyBytes: Buffer.byteLength(bodyText, 'utf8'),
    contentType:
      typeof res.headers['content-type'] === 'string' ? res.headers['content-type'] : undefined,
    timing: {
      ttfbMs: Math.round(ttfb),
      downloadMs: Math.round(total - ttfb),
      totalMs: Math.round(total),
    },
    redirects: [],
  };
}

function buildUrl(req: RequestDescriptor): string {
  let url = req.url;
  // Apply path variables
  for (const pv of req.pathVars ?? []) {
    if (pv.enabled === false || !pv.key) continue;
    url = url.replace(`:${pv.key}`, encodeURIComponent(pv.value));
    url = url.replace(`{${pv.key}}`, encodeURIComponent(pv.value));
  }
  const params = (req.params ?? []).filter((p) => p.enabled !== false && p.key);
  if (!params.length) return url;
  const sep = url.includes('?') ? '&' : '?';
  return (
    url +
    sep +
    params.map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`).join('&')
  );
}

function parseDigestChallenge(header: string): {
  realm?: string;
  nonce?: string;
  qop?: 'auth' | 'auth-int';
  algorithm?: 'MD5' | 'SHA-256';
  opaque?: string;
} {
  const out: any = {};
  // Strip leading "Digest " / "digest "
  const body = header.replace(/^digest\s+/i, '');
  const re = /(\w+)\s*=\s*(?:"([^"]*)"|([^,\s]+))/g;
  let m;
  while ((m = re.exec(body))) {
    const key = m[1].toLowerCase();
    const value = m[2] ?? m[3];
    if (key === 'realm') out.realm = value;
    else if (key === 'nonce') out.nonce = value;
    else if (key === 'qop') out.qop = value.includes('auth-int') ? 'auth-int' : 'auth';
    else if (key === 'algorithm') out.algorithm = value.toUpperCase().startsWith('SHA-256') ? 'SHA-256' : 'MD5';
    else if (key === 'opaque') out.opaque = value;
  }
  return out;
}

async function guardSsrf(hostname: string): Promise<void> {
  if (ALLOW_PRIVATE) return;
  const literal = isIP(hostname);
  if (literal) {
    if (isPrivateIp(hostname)) throw new Error(`SSRF blocked: ${hostname}`);
    return;
  }
  const addrs = await dnsResolve(hostname).catch(() => [] as string[]);
  if (addrs.length === 0) return;
  for (const a of addrs) {
    if (isPrivateIp(a)) throw new Error(`SSRF blocked: ${hostname} → ${a}`);
  }
}
