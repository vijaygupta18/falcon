'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace } from '@/lib/workspace';
import { runPreRequestScript, runTestScript, type ScriptVarBag } from '@falcon/sandbox';
import { interpolate } from '@falcon/templating';
import { env } from '@/lib/env';

export async function listFlows() {
  const { workspace } = await getActiveWorkspace();
  return db.flow.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function createFlow(name: string) {
  const { workspace } = await getActiveWorkspace();
  const f = await db.flow.create({
    data: { workspaceId: workspace.id, name, graph: { nodes: [], edges: [] } },
  });
  revalidatePath('/app/flows');
  return f;
}

export async function saveFlowGraph(id: string, graph: any) {
  const { workspace } = await getActiveWorkspace();
  await db.flow.updateMany({
    where: { id, workspaceId: workspace.id },
    data: { graph },
  });
  revalidatePath('/app/flows');
}

export async function deleteFlow(id: string) {
  const { workspace } = await getActiveWorkspace();
  await db.flow.deleteMany({ where: { id, workspaceId: workspace.id } });
  revalidatePath('/app/flows');
}

export async function runFlow(id: string) {
  const { workspace } = await getActiveWorkspace();
  const flow = await db.flow.findFirst({ where: { id, workspaceId: workspace.id } });
  if (!flow) throw new Error('Flow not found');
  const graph = flow.graph as { nodes: Array<{ id: string; requestId: string }>; edges: any[] };
  if (!graph.nodes || graph.nodes.length === 0) return [];

  const globals = await db.globals.findUnique({ where: { workspaceId: workspace.id } });
  const activeEnv = await db.environment.findFirst({
    where: { workspaceId: workspace.id, isActive: true },
  });

  const vars: ScriptVarBag = {
    global: { ...((globals?.vars as any) ?? {}) },
    collection: {},
    environment: { ...((activeEnv?.vars as any) ?? {}) },
    data: {},
    local: {},
  };

  const results: any[] = [];
  for (const node of graph.nodes) {
    const r = await db.request.findUnique({ where: { id: node.requestId } });
    if (!r) {
      results.push({ name: 'missing', method: '?', status: 0, durationMs: 0, error: 'Request gone' });
      break;
    }
    const pre = await db.preRequestScript.findUnique({
      where: { ownerType_ownerId: { ownerType: 'REQUEST', ownerId: r.id } },
    });
    const test = await db.testScript.findUnique({
      where: { ownerType_ownerId: { ownerType: 'REQUEST', ownerId: r.id } },
    });

    const headers = ((r.headers as any[]) ?? []).filter((h) => h.enabled !== false && h.key);

    if (pre?.code?.trim()) {
      const out = runPreRequestScript(
        pre.code,
        { method: r.method, url: r.url, headers, body: r.body as any },
        vars,
      );
      Object.assign(vars.environment!, out.vars.environment ?? {});
      Object.assign(vars.global!, out.vars.global ?? {});
      for (const [k, v] of Object.entries(out.headerOverrides)) {
        const idx = headers.findIndex((h) => h.key.toLowerCase() === k.toLowerCase());
        if (idx >= 0) headers[idx].value = v;
        else headers.push({ key: k, value: v, enabled: true });
      }
    }

    const desc = interpolate(
      {
        protocol: 'HTTP',
        method: r.method,
        url: r.url,
        params: ((r.params as any[]) ?? []).filter((p) => p.enabled !== false && p.key),
        headers,
        pathVars: (r.pathVars as any[]) ?? [],
        body: r.body ?? { kind: 'NONE' },
        auth: r.authConfig ?? { type: 'NONE' },
        settings: {
          followRedirects: true,
          maxRedirects: 10,
          sslVerify: true,
          timeoutMs: 60_000,
          encoding: 'utf8',
          cookieJar: true,
          decompress: true,
        },
      },
      vars as any,
    );

    const t0 = Date.now();
    let status = 0;
    let durationMs = 0;
    let error: string | undefined;
    try {
      const res = await fetch(`${env.PROXY_URL}/execute`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(desc),
      });
      durationMs = Date.now() - t0;
      if (!res.ok) {
        error = `Proxy ${res.status}: ${(await res.text()).slice(0, 200)}`;
      } else {
        const body = await res.json();
        status = body.status;
        if (test?.code?.trim()) {
          const out = runTestScript(
            test.code,
            { method: desc.method, url: desc.url, headers: desc.headers, body: desc.body },
            {
              status: body.status,
              headers: body.headers,
              bodyText: body.bodyText,
              contentType: body.contentType,
              responseTime: body.timing?.totalMs ?? durationMs,
            },
            vars,
          );
          Object.assign(vars.environment!, out.vars.environment ?? {});
          Object.assign(vars.global!, out.vars.global ?? {});
        }
      }
    } catch (e) {
      error = (e as Error).message;
    }
    results.push({ name: r.name, method: r.method, status, durationMs, error });
    if (error || status === 0) break;
  }
  return results;
}
