import 'dotenv/config';
import cron from 'node-cron';
import { db } from '@falcon/db';
import { interpolate } from '@falcon/templating';
import type { ScriptVarBag } from '@falcon/sandbox';

const PROXY_URL = process.env.PROXY_URL ?? 'http://localhost:3001';
const POLL_INTERVAL_MS = 30_000;

console.log('[worker] Falcon worker starting…');

const scheduled = new Map<string, cron.ScheduledTask>();

async function syncMonitors() {
  const monitors = await db.monitor.findMany({
    where: { status: 'ACTIVE' },
    include: { collection: { include: { requests: true } } },
  });

  for (const id of [...scheduled.keys()]) {
    if (!monitors.find((m) => m.id === id)) {
      scheduled.get(id)!.stop();
      scheduled.delete(id);
      console.log(`[worker] unscheduled monitor ${id}`);
    }
  }

  for (const m of monitors) {
    if (scheduled.has(m.id)) continue;
    if (!cron.validate(m.cron)) {
      console.warn(`[worker] invalid cron ${m.cron} for monitor ${m.id}`);
      continue;
    }
    const task = cron.schedule(m.cron, async () => {
      try {
        await executeMonitor(m.id);
      } catch (e) {
        console.error(`[worker] monitor ${m.id} failed:`, e);
      }
    });
    scheduled.set(m.id, task);
    console.log(`[worker] scheduled monitor ${m.id} (${m.cron}) for ${m.collection.name}`);
  }
}

async function executeMonitor(monitorId: string) {
  const monitor = await db.monitor.findUnique({
    where: { id: monitorId },
    include: { collection: { include: { requests: { orderBy: { order: 'asc' } } } }, environment: true },
  });
  if (!monitor) return;
  const globals = await db.globals.findUnique({ where: { workspaceId: monitor.workspaceId } });

  const vars: ScriptVarBag = {
    global: { ...((globals?.vars as any) ?? {}) },
    collection: {},
    environment: { ...((monitor.environment?.vars as any) ?? {}) },
    data: {},
    local: {},
  };

  const owner = await db.workspaceMember.findFirst({
    where: { workspaceId: monitor.workspaceId, role: 'OWNER' },
  });
  if (!owner) return;

  const run = await db.run.create({
    data: {
      workspaceId: monitor.workspaceId,
      collectionId: monitor.collectionId,
      environmentId: monitor.environmentId,
      mode: 'SEQUENTIAL',
      status: 'RUNNING',
      startedById: owner.userId,
    },
  });
  const iteration = await db.runIteration.create({
    data: { runId: run.id, index: 0, vars: vars.environment ?? {} },
  });

  let allPassed = true;
  for (const r of monitor.collection.requests) {
    const headers = ((r.headers as any[]) ?? []).filter((h) => h.enabled !== false && h.key);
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
        settings: { followRedirects: true, maxRedirects: 10, sslVerify: true, timeoutMs: 60000, encoding: 'utf8', cookieJar: true, decompress: true },
      },
      vars as any,
    );
    const t0 = Date.now();
    let status = 0;
    let body: any = null;
    try {
      const res = await fetch(`${PROXY_URL}/execute`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(desc),
      });
      if (res.ok) {
        body = await res.json();
        status = body.status;
      } else {
        allPassed = false;
      }
    } catch {
      allPassed = false;
    }
    if (status === 0 || status >= 400) allPassed = false;
    await db.runResult.create({
      data: {
        runIterationId: iteration.id,
        requestId: r.id,
        status,
        durationMs: Date.now() - t0,
        response: body ?? {},
        testResults: [],
      },
    });
  }

  await db.run.update({
    where: { id: run.id },
    data: { status: allPassed ? 'PASSED' : 'FAILED', finishedAt: new Date() },
  });
  await db.monitorRun.create({
    data: { monitorId: monitor.id, runId: run.id, status: allPassed ? 'PASSED' : 'FAILED' },
  });

  console.log(`[worker] monitor ${monitor.id} ${allPassed ? 'PASSED' : 'FAILED'} (${monitor.collection.name})`);
}

await syncMonitors();
setInterval(() => {
  syncMonitors().catch((e) => console.error('[worker] sync error:', e));
}, POLL_INTERVAL_MS);
