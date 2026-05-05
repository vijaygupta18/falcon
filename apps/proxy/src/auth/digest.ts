import { createHash } from 'node:crypto';
import type { RequestDescriptor } from '@falcon/types';

interface DigestAuth {
  type: 'DIGEST';
  username: string;
  password: string;
  realm?: string;
  nonce?: string;
  qop?: 'auth' | 'auth-int';
  algorithm?: 'MD5' | 'MD5-sess' | 'SHA-256' | 'SHA-256-sess';
}

/** Pre-emptive Digest header. For full challenge-response we'd retry on 401 — TODO. */
export async function applyDigest(
  req: RequestDescriptor,
  target: URL,
  headers: Map<string, string>,
  auth: DigestAuth,
): Promise<void> {
  if (!auth.realm || !auth.nonce) return; // wait for 401 in real flow
  const algo = auth.algorithm ?? 'MD5';
  const hashFn = algo.startsWith('SHA-256') ? 'sha256' : 'md5';
  const ha1 = createHash(hashFn)
    .update(`${auth.username}:${auth.realm}:${auth.password}`)
    .digest('hex');
  const ha2 = createHash(hashFn)
    .update(`${req.method}:${target.pathname}${target.search}`)
    .digest('hex');
  const cnonce = Math.random().toString(36).slice(2, 10);
  const nc = '00000001';
  const response = createHash(hashFn)
    .update(`${ha1}:${auth.nonce}:${nc}:${cnonce}:${auth.qop ?? 'auth'}:${ha2}`)
    .digest('hex');
  headers.set(
    'authorization',
    `Digest username="${auth.username}", realm="${auth.realm}", nonce="${auth.nonce}", uri="${target.pathname}${target.search}", qop=${auth.qop ?? 'auth'}, nc=${nc}, cnonce="${cnonce}", response="${response}", algorithm=${algo}`,
  );
}
