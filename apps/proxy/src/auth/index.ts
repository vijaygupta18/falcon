import type { RequestDescriptor } from '@falcon/types';
import { signAwsSigV4 } from './aws-sigv4';
import { applyOAuth1 } from './oauth1';
import { applyOAuth2 } from './oauth2';
import { applyDigest } from './digest';
import { applyHawk } from './hawk';
import { applyNtlm } from './ntlm';
import { applyAkamai } from './akamai';
import { applyAsap } from './asap';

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
