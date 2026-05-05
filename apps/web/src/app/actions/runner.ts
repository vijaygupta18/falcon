'use server';

import { db } from '@falcon/db';
import { runPreRequestScript, runTestScript, type ScriptVarBag } from '@falcon/sandbox';
import { interpolate } from '@falcon/templating';
import { getActiveWorkspace, requireUser } from '@/lib/workspace';
import { env } from '@/lib/env';

interface RunInput {
  collectionId: string;
  iterations: number;
  delayMs: number;
}

export interface RunRow {
  requestId: string;
  name: string;
  method: string;
  status: number;
  durationMs: number;
  tests: Array<{ name: string; passed: boolean; error?: string }>;
  error?: string;
}

export async function runCollection(input: RunInput): Promise<RunRow[]> {
  const user = await requireUser();
  const { workspace } = await getActiveWorkspace();
  const collection = await db.collection.findFirst({
    where: { id: input.collectionId, workspaceId: workspace.id },
    include: { requests: { orderBy: { order: 'asc' } } },
  });
  if (!collection) throw new Error('Collection not found');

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

  const results: RunRow[] = [];

  // Persist a Run row.
  const run = await db.run.create({
    data: {
      workspaceId: workspace.id,
      collectionId: collection.id,
      environmentId: activeEnv?.id,
      mode: 'SEQUENTIAL',
      status: 'RUNNING',
      startedById: user.id,
    },
  });

  try {
    for (let iter = 0; iter < input.iterations; iter++) {
      const iteration = await db.runIteration.create({
        data: { runId: run.id, index: iter, vars: { ...vars.environment } },
      });

      for (const r of collection.requests) {
        const startedAt = Date.now();
        const row: RunRow = {
          requestId: r.id,
          name: r.name,
          method: r.method,
          status: 0,
          durationMs: 0,
          tests: [],
        };

        try {
          const pre = await db.preRequestScript.findUnique({
            where: { ownerType_ownerId: { ownerType: 'REQUEST', ownerId: r.id } },
          });
          const test = await db.testScript.findUnique({
            where: { ownerType_ownerId: { ownerType: 'REQUEST', ownerId: r.id } },
          });

          const headers = (r.headers as any[]) ?? [];

          if (pre?.code?.trim()) {
            const out = runPreRequestScript(
              pre.code,
              { method: r.method, url: r.url, headers, body: r.body as any },
              vars,
            );
            Object.assign(vars.global!, out.vars.global ?? {});
            Object.assign(vars.environment!, out.vars.environment ?? {});
            Object.assign(vars.collection!, out.vars.collection ?? {});
            Object.assign(vars.local!, out.vars.local ?? {});
            for (const [k, v] of Object.entries(out.headerOverrides)) {
              const idx = headers.findIndex((h: any) => h.key.toLowerCase() === k.toLowerCase());
              if (idx >= 0) headers[idx].value = v;
              else headers.push({ key: k, value: v, enabled: true });
            }
          }

          const descriptor = interpolate(
            {
              protocol: 'HTTP',
              method: r.method,
              url: r.url,
              params: ((r.params as any[]) ?? []).filter(
                (p) => p.enabled !== false && p.key,
              ),
              headers: headers.filter((h: any) => h.enabled !== false && h.key),
              pathVars: (r.pathVars as any[]) ?? [],
              body: r.body ?? { kind: 'NONE' },
              auth: r.authConfig ?? { type: 'NONE' },
              settings: { ...((r.settings as any) ?? {}) },
            },
            vars as any,
          );

          const t0 = Date.now();
          const res = await fetch(`${env.PROXY_URL}/execute`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              ...descriptor,
              settings: {
                followRedirects: true,
                maxRedirects: 10,
                sslVerify: true,
                timeoutMs: 60_000,
                encoding: 'utf8',
                cookieJar: true,
                decompress: true,
                ...descriptor.settings,
              },
            }),
          });
          row.durationMs = Date.now() - t0;
          if (!res.ok) {
            row.error = `Proxy ${res.status}: ${(await res.text()).slice(0, 300)}`;
          } else {
            const body = await res.json();
            row.status = body.status;

            if (test?.code?.trim()) {
              const out = runTestScript(
                test.code,
                { method: descriptor.method, url: descriptor.url, headers: descriptor.headers, body: descriptor.body },
                {
                  status: body.status,
                  headers: body.headers,
                  bodyText: body.bodyText,
                  contentType: body.contentType,
                  responseTime: body.timing?.totalMs ?? row.durationMs,
                },
                vars,
              );
              Object.assign(vars.global!, out.vars.global ?? {});
              Object.assign(vars.environment!, out.vars.environment ?? {});
              Object.assign(vars.collection!, out.vars.collection ?? {});
              Object.assign(vars.local!, out.vars.local ?? {});
              row.tests = out.tests;
            }

            await db.runResult.create({
              data: {
                runIterationId: iteration.id,
                requestId: r.id,
                status: body.status,
                durationMs: row.durationMs,
                response: body,
                testResults: row.tests,
              },
            });
          }
        } catch (e) {
          row.error = (e as Error).message;
        }

        results.push(row);
        if (input.delayMs > 0) await new Promise((r) => setTimeout(r, input.delayMs));
      }
    }

    // Persist mutated env / globals.
    if (activeEnv) {
      await db.environment.update({
        where: { id: activeEnv.id },
        data: { vars: vars.environment ?? activeEnv.vars },
      });
    }
    if (globals) {
      await db.globals.update({
        where: { workspaceId: workspace.id },
        data: { vars: vars.global ?? globals.vars },
      });
    }

    const failed = results.some((r) => r.error || r.status === 0 || r.tests.some((t) => !t.passed));
    await db.run.update({
      where: { id: run.id },
      data: { status: failed ? 'FAILED' : 'PASSED', finishedAt: new Date() },
    });
  } catch (e) {
    await db.run.update({
      where: { id: run.id },
      data: { status: 'FAILED', finishedAt: new Date() },
    });
    throw e;
  }

  return results;
}
