import { createHmac, createHash } from 'node:crypto';
import type { RequestDescriptor } from '@falcon/types';

interface HawkAuth {
  type: 'HAWK';
  authId: string;
  authKey: string;
  algorithm?: 'sha1' | 'sha256';
  user?: string;
  nonce?: string;
  ext?: string;
  app?: string;
  dlg?: string;
  timestamp?: string;
}

export async function applyHawk(
  req: RequestDescriptor,
  target: URL,
  headers: Map<string, string>,
  body: Buffer | string | undefined,
  auth: HawkAuth,
): Promise<void> {
  const ts = auth.timestamp ?? Math.floor(Date.now() / 1000).toString();
  const nonce = auth.nonce ?? Math.random().toString(36).slice(2, 10);
  const algo = auth.algorithm ?? 'sha256';

  let payloadHash = '';
  if (body) {
    const ct = headers.get('content-type') ?? '';
    payloadHash = createHash(algo)
      .update(`hawk.1.payload\n${ct.split(';')[0]?.trim()}\n${body}\n`)
      .digest('base64');
  }

  const mac = createHmac(algo, auth.authKey)
    .update(
      `hawk.1.header\n${ts}\n${nonce}\n${req.method}\n${target.pathname}${target.search}\n${target.hostname}\n${target.port || (target.protocol === 'https:' ? '443' : '80')}\n${payloadHash}\n${auth.ext ?? ''}\n`,
    )
    .digest('base64');

  const parts = [
    `id="${auth.authId}"`,
    `ts="${ts}"`,
    `nonce="${nonce}"`,
    payloadHash ? `hash="${payloadHash}"` : '',
    auth.ext ? `ext="${auth.ext}"` : '',
    `mac="${mac}"`,
    auth.app ? `app="${auth.app}"` : '',
    auth.dlg ? `dlg="${auth.dlg}"` : '',
  ].filter(Boolean);
  headers.set('authorization', `Hawk ${parts.join(', ')}`);
}
