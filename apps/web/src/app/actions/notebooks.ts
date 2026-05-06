'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace } from '@/lib/workspace';
import { interpolate } from '@falcon/templating';
import { env } from '@/lib/env';

export async function createNotebook(name: string) {
  const { workspace } = await getActiveWorkspace();
  const f = await db.flow.create({
    data: { workspaceId: workspace.id, name, graph: { kind: 'NOTEBOOK', cells: [] } },
  });
  revalidatePath('/app/notebooks');
  return f;
}

export async function saveNotebook(id: string, cells: Array<any>) {
  const { workspace } = await getActiveWorkspace();
  await db.flow.updateMany({
    where: { id, workspaceId: workspace.id },
    data: { graph: { kind: 'NOTEBOOK', cells } },
  });
  revalidatePath('/app/notebooks');
}

export async function deleteNotebook(id: string) {
  const { workspace } = await getActiveWorkspace();
  await db.flow.deleteMany({ where: { id, workspaceId: workspace.id } });
  revalidatePath('/app/notebooks');
}

export async function runNotebookCell(requestId: string) {
  const { workspace } = await getActiveWorkspace();
  const r = await db.request.findFirst({
    where: { id: requestId, collection: { workspaceId: workspace.id } },
  });
  if (!r) throw new Error('Request not found');
  const globals = await db.globals.findUnique({ where: { workspaceId: workspace.id } });
  const activeEnv = await db.environment.findFirst({
    where: { workspaceId: workspace.id, isActive: true },
  });
  const vars = {
    global: (globals?.vars as any) ?? {},
    collection: {},
    environment: (activeEnv?.vars as any) ?? {},
    data: {},
    local: {},
  };

  const desc = interpolate(
    {
      protocol: 'HTTP',
      method: r.method,
      url: r.url,
      params: ((r.params as any[]) ?? []).filter((p) => p.enabled !== false && p.key),
      headers: ((r.headers as any[]) ?? []).filter((h) => h.enabled !== false && h.key),
      pathVars: (r.pathVars as any[]) ?? [],
      body: r.body ?? { kind: 'NONE' },
      auth: r.authConfig ?? { type: 'NONE' },
      settings: { followRedirects: true, maxRedirects: 10, sslVerify: true, timeoutMs: 60000, encoding: 'utf8', cookieJar: true, decompress: true },
    },
    vars as any,
  );

  const t0 = Date.now();
  const res = await fetch(`${env.PROXY_URL}/execute`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(desc),
  });
  if (!res.ok) {
    return { error: `Proxy ${res.status}: ${(await res.text()).slice(0, 200)}` };
  }
  const body = await res.json();
  return { status: body.status, durationMs: Date.now() - t0, bodyText: body.bodyText, contentType: body.contentType };
}
