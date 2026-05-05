'use server';

import { auth } from '@falcon/auth';
import { db } from '@falcon/db';
import { env } from '@/lib/env';

interface SendInput {
  method: string;
  url: string;
  params: Array<{ key: string; value: string; enabled: boolean }>;
  headers: Array<{ key: string; value: string; enabled: boolean }>;
  body: any;
  auth: any;
}

export async function sendRequest(input: SendInput) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Not authenticated');

  const descriptor = {
    protocol: 'HTTP',
    method: input.method,
    url: input.url,
    params: input.params.filter((p) => p.enabled !== false && p.key),
    headers: input.headers.filter((h) => h.enabled !== false && h.key),
    pathVars: [],
    body: input.body ?? { kind: 'NONE' },
    auth: input.auth ?? { type: 'NONE' },
    settings: {
      followRedirects: true,
      maxRedirects: 10,
      sslVerify: true,
      timeoutMs: 60_000,
      encoding: 'utf8',
      cookieJar: true,
      decompress: true,
    },
  };

  const t0 = Date.now();
  const res = await fetch(`${env.PROXY_URL}/execute`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(descriptor),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Proxy ${res.status}: ${txt.slice(0, 300)}`);
  }
  const result = await res.json();

  // Log to history (best-effort).
  try {
    const ws = await db.workspace.findFirst({
      where: { members: { some: { userId: session.user.id } } },
    });
    if (ws) {
      await db.historyEntry.create({
        data: {
          userId: session.user.id,
          workspaceId: ws.id,
          requestSnapshot: descriptor,
          responseSnapshot: result,
          durationMs: Date.now() - t0,
        },
      });
    }
  } catch {
    // ignore
  }

  return result;
}
