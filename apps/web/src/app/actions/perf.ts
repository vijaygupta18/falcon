'use server';

import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { interpolate } from '@falcon/templating';
import { env as appEnv } from '@/lib/env';

export async function runPerf(input: { requestId: string; vus: number; durationMs: number }) {
  const { workspace } = await getActiveWorkspace();
  const r = await db.request.findFirst({
    where: { id: input.requestId, collection: { workspaceId: workspace.id } },
  });
  if (!r) throw new Error('Request not found');
  const globals = await db.globals.findUnique({ where: { workspaceId: workspace.id } });
  const env = await db.environment.findFirst({
    where: { workspaceId: workspace.id, isActive: true },
  });
  const vars = {
    global: (globals?.vars as any) ?? {},
    collection: {},
    environment: (env?.vars as any) ?? {},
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

  const perfTest = await db.perfTest.create({
    data: {
      workspaceId: workspace.id,
      collectionId: r.collectionId,
      name: `${r.method} ${r.name}`,
      profile: { vus: input.vus, durationMs: input.durationMs },
    },
  });
  const perfRun = await db.perfRun.create({
    data: { perfTestId: perfTest.id, status: 'RUNNING' },
  });

  const latencies: number[] = [];
  let errors = 0;
  let total = 0;
  const deadline = Date.now() + input.durationMs;

  const oneWorker = async () => {
    while (Date.now() < deadline) {
      const t0 = Date.now();
      try {
        const res = await fetch(`${appEnv.PROXY_URL}/execute`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(desc),
        });
        const ms = Date.now() - t0;
        const ok = res.ok;
        if (!ok) {
          errors++;
        } else {
          const body = await res.json();
          if (body.status >= 400 || body.error) errors++;
        }
        latencies.push(ms);
        total++;
      } catch {
        errors++;
        total++;
      }
    }
  };

  await Promise.all(Array.from({ length: input.vus }, () => oneWorker()));

  latencies.sort((a, b) => a - b);
  const pct = (p: number) =>
    latencies.length ? latencies[Math.min(latencies.length - 1, Math.floor((p / 100) * latencies.length))]! : 0;
  const p50 = pct(50);
  const p95 = pct(95);
  const p99 = pct(99);
  const errRate = total ? errors / total : 0;
  const rps = total / (input.durationMs / 1000);

  await db.perfRun.update({
    where: { id: perfRun.id },
    data: {
      status: errRate > 0.5 ? 'FAILED' : 'PASSED',
      latencyP50: p50,
      latencyP95: p95,
      latencyP99: p99,
      errRate,
      finishedAt: new Date(),
    },
  });

  return { p50, p95, p99, errRate, total, rps };
}
