import { createHmac, createHash } from 'node:crypto';
import type { RequestDescriptor } from '@falcon/types';

interface AkamaiAuth {
  type: 'AKAMAI';
  accessToken: string;
  clientToken: string;
  clientSecret: string;
  nonce?: string;
  timestamp?: string;
  baseUri?: string;
  headersToSign?: string[];
  maxBodySize?: number;
}

/** EdgeGrid signature — https://techdocs.akamai.com/developer/docs/edgegrid */
export async function applyAkamai(
  req: RequestDescriptor,
  target: URL,
  headers: Map<string, string>,
  body: Buffer | string | undefined,
  auth: AkamaiAuth,
): Promise<void> {
  const ts =
    auth.timestamp ??
    new Date().toISOString().replace(/\.\d{3}/, '').replace(/[-:]/g, '').replace(/T/, 'T').slice(0, 17) + '+0000';
  const nonce = auth.nonce ?? crypto.randomUUID();

  const authHeader = `EG1-HMAC-SHA256 client_token=${auth.clientToken};access_token=${auth.accessToken};timestamp=${ts};nonce=${nonce};`;

  const signedHeaderStr =
    (auth.headersToSign ?? [])
      .map((h) => `${h.toLowerCase()}:${(headers.get(h.toLowerCase()) ?? '').trim()}`)
      .join('\t') + '\t';

  const max = auth.maxBodySize ?? 131072;
  let bodyHash = '';
  if (req.method !== 'GET' && req.method !== 'HEAD' && body) {
    const buf = typeof body === 'string' ? Buffer.from(body) : body;
    bodyHash = createHash('sha256').update(buf.subarray(0, max)).digest('base64');
  }

  const dataToSign = [
    req.method,
    target.protocol.replace(':', ''),
    target.host,
    target.pathname + target.search,
    signedHeaderStr,
    bodyHash,
    `${authHeader}`,
  ].join('\t');

  const signKey = createHmac('sha256', auth.clientSecret).update(ts).digest('base64');
  const signature = createHmac('sha256', signKey).update(dataToSign).digest('base64');

  headers.set('authorization', `${authHeader}signature=${signature}`);
}
