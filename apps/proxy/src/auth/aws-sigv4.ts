import type { RequestDescriptor } from '@falcon/types';
import { createHash, createHmac } from 'node:crypto';

interface AwsAuth {
  type: 'AWS_SIG_V4';
  accessKey: string;
  secretKey: string;
  sessionToken?: string;
  region: string;
  service: string;
}

/** Reference: https://docs.aws.amazon.com/general/latest/gr/sigv4-signed-request-examples.html */
export function signAwsSigV4(
  req: RequestDescriptor,
  target: URL,
  headers: Map<string, string>,
  body: Buffer | string | undefined,
  auth: AwsAuth,
): void {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);

  if (auth.sessionToken) headers.set('x-amz-security-token', auth.sessionToken);
  headers.set('x-amz-date', amzDate);
  headers.set('host', target.host);

  const payloadHash = createHash('sha256').update(body ?? '').digest('hex');
  headers.set('x-amz-content-sha256', payloadHash);

  const canonicalUri =
    target.pathname.length === 0 ? '/' : encodeURI(target.pathname).replace(/'/g, '%27');
  const canonicalQuery = [...target.searchParams.entries()]
    .map(([k, v]) => [encodeURIComponent(k), encodeURIComponent(v)] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');

  const sortedHeaders = [...headers.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  const canonicalHeaders = sortedHeaders.map(([k, v]) => `${k}:${v.trim()}`).join('\n') + '\n';
  const signedHeaders = sortedHeaders.map(([k]) => k).join(';');

  const canonicalRequest = [
    req.method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${auth.region}/${auth.service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n');

  const kDate = createHmac('sha256', `AWS4${auth.secretKey}`).update(dateStamp).digest();
  const kRegion = createHmac('sha256', kDate).update(auth.region).digest();
  const kService = createHmac('sha256', kRegion).update(auth.service).digest();
  const kSigning = createHmac('sha256', kService).update('aws4_request').digest();
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  headers.set(
    'authorization',
    `AWS4-HMAC-SHA256 Credential=${auth.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  );
}
