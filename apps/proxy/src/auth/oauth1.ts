import { createHmac } from 'node:crypto';
import type { RequestDescriptor } from '@falcon/types';

interface OAuth1Auth {
  type: 'OAUTH1';
  consumerKey: string;
  consumerSecret: string;
  token?: string;
  tokenSecret?: string;
  signatureMethod?: 'HMAC-SHA1' | 'HMAC-SHA256' | 'PLAINTEXT' | 'RSA-SHA1';
  addParamsToHeader?: boolean;
}

export async function applyOAuth1(
  req: RequestDescriptor,
  target: URL,
  headers: Map<string, string>,
  _body: Buffer | string | undefined,
  auth: OAuth1Auth,
): Promise<void> {
  const oauth: Record<string, string> = {
    oauth_consumer_key: auth.consumerKey,
    oauth_nonce: Math.random().toString(36).slice(2) + Date.now().toString(36),
    oauth_signature_method: auth.signatureMethod ?? 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_version: '1.0',
  };
  if (auth.token) oauth.oauth_token = auth.token;

  const all: Record<string, string> = { ...oauth };
  for (const [k, v] of target.searchParams) all[k] = v;

  const baseStr = [
    req.method.toUpperCase(),
    encodeURIComponent(`${target.origin}${target.pathname}`),
    encodeURIComponent(
      Object.keys(all)
        .sort()
        .map((k) => `${pe(k)}=${pe(all[k]!)}`)
        .join('&'),
    ),
  ].join('&');
  const key = `${pe(auth.consumerSecret)}&${pe(auth.tokenSecret ?? '')}`;
  const sig =
    auth.signatureMethod === 'PLAINTEXT'
      ? key
      : createHmac(auth.signatureMethod === 'HMAC-SHA256' ? 'sha256' : 'sha1', key)
          .update(baseStr)
          .digest('base64');
  oauth.oauth_signature = sig;

  if (auth.addParamsToHeader !== false) {
    const header =
      'OAuth ' +
      Object.keys(oauth)
        .sort()
        .map((k) => `${pe(k)}="${pe(oauth[k]!)}"`)
        .join(', ');
    headers.set('authorization', header);
  } else {
    for (const [k, v] of Object.entries(oauth)) target.searchParams.set(k, v);
  }
}

function pe(s: string): string {
  return encodeURIComponent(s).replace(/[!*'()]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}
