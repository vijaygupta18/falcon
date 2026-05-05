import type { RequestDescriptor } from '@falcon/types';
import { signAwsSigV4 } from './aws-sigv4.js';
import { applyOAuth1 } from './oauth1.js';
import { applyOAuth2 } from './oauth2.js';
import { applyDigest } from './digest.js';
import { applyHawk } from './hawk.js';
import { applyNtlm } from './ntlm.js';
import { applyAkamai } from './akamai.js';
import { applyAsap } from './asap.js';

/** Mutate `headers` (and possibly `target` query string) to apply the configured auth. */
export async function applyAuth(
  req: RequestDescriptor,
  target: URL,
  headers: Map<string, string>,
  body: Buffer | string | undefined,
): Promise<void> {
  const a = req.auth;
  if (!a || a.type === 'NONE' || a.type === 'INHERIT') return;

  switch (a.type) {
    case 'BEARER':
      headers.set('authorization', `Bearer ${a.token}`);
      return;
    case 'BASIC':
      headers.set(
        'authorization',
        `Basic ${Buffer.from(`${a.username}:${a.password}`).toString('base64')}`,
      );
      return;
    case 'API_KEY':
      if (a.in === 'header') headers.set(a.key.toLowerCase(), a.value);
      else target.searchParams.set(a.key, a.value);
      return;
    case 'AWS_SIG_V4':
      signAwsSigV4(req, target, headers, body, a);
      return;
    case 'OAUTH1':
      await applyOAuth1(req, target, headers, body, a);
      return;
    case 'OAUTH2':
      await applyOAuth2(req, target, headers, a);
      return;
    case 'DIGEST':
      await applyDigest(req, target, headers, a);
      return;
    case 'HAWK':
      await applyHawk(req, target, headers, body, a);
      return;
    case 'NTLM':
      await applyNtlm(req, target, headers, a);
      return;
    case 'AKAMAI':
      await applyAkamai(req, target, headers, body, a);
      return;
    case 'ASAP':
      await applyAsap(headers, a);
      return;
  }
}
