import type { RequestDescriptor } from '@falcon/types';
import { Buffer } from 'node:buffer';

export interface BuiltBody {
  body?: Buffer | string;
  contentType?: string;
}

export function buildBody(req: RequestDescriptor): BuiltBody {
  const b = req.body;
  if (!b || b.kind === 'NONE') return {};
  if (b.kind === 'RAW') {
    return {
      body: b.text,
      contentType: {
        json: 'application/json',
        xml: 'application/xml',
        html: 'text/html',
        text: 'text/plain',
        javascript: 'application/javascript',
      }[b.language],
    };
  }
  if (b.kind === 'URLENCODED') {
    const enabled = b.parts.filter((p) => p.enabled !== false && p.key);
    const enc = enabled
      .map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`)
      .join('&');
    return { body: enc, contentType: 'application/x-www-form-urlencoded' };
  }
  if (b.kind === 'GRAPHQL') {
    return {
      body: JSON.stringify({ query: b.query, variables: b.variables, operationName: b.operationName }),
      contentType: 'application/json',
    };
  }
  if (b.kind === 'BINARY') {
    // TODO: stream from S3 by fileKey. For now, leave as empty placeholder.
    return { contentType: b.contentType ?? 'application/octet-stream' };
  }
  if (b.kind === 'FORM_DATA') {
    const boundary = `----FalconBoundary${Math.random().toString(36).slice(2, 10)}`;
    const chunks: Buffer[] = [];
    for (const p of b.parts) {
      if (p.enabled === false || !p.key) continue;
      chunks.push(Buffer.from(`--${boundary}\r\n`));
      if ((p as any).kind === 'file' && (p as any).fileKey) {
        chunks.push(
          Buffer.from(
            `Content-Disposition: form-data; name="${p.key}"; filename="${(p as any).fileKey}"\r\nContent-Type: ${
              (p as any).contentType ?? 'application/octet-stream'
            }\r\n\r\n`,
          ),
        );
        // TODO: stream blob from S3.
        chunks.push(Buffer.from('')); // placeholder
      } else {
        chunks.push(Buffer.from(`Content-Disposition: form-data; name="${p.key}"\r\n\r\n`));
        chunks.push(Buffer.from(p.value ?? ''));
      }
      chunks.push(Buffer.from('\r\n'));
    }
    chunks.push(Buffer.from(`--${boundary}--\r\n`));
    return { body: Buffer.concat(chunks), contentType: `multipart/form-data; boundary=${boundary}` };
  }
  return {};
}
