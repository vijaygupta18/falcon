'use server';

import { auth } from '@falcon/auth';
import { db } from '@falcon/db';
import { interpolate } from '@falcon/templating';
import { runPreRequestScript, runTestScript, type ScriptVarBag } from '@falcon/sandbox';
import { env } from '@/lib/env';
import { buildCookieHeader, persistResponseCookies } from './cookies';

interface SendInput {
  method: string;
  url: string;
  params: Array<{ key: string; value: string; enabled: boolean }>;
  headers: Array<{ key: string; value: string; enabled: boolean }>;
  body: any;
  auth: any;
  preRequestScript?: string;
  testScript?: string;
}

export async function sendRequest(input: SendInput) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Not authenticated');

  // Load active env + globals for variable interpolation.
  const ws = await db.workspace.findFirst({
    where: { members: { some: { userId: session.user.id } } },
  });
  const globals = ws ? await db.globals.findUnique({ where: { workspaceId: ws.id } }) : null;
  const activeEnv = ws
    ? await db.environment.findFirst({ where: { workspaceId: ws.id, isActive: true } })
    : null;

  const vars: ScriptVarBag = {
    global: (globals?.vars ?? {}) as Record<string, string>,
    environment: (activeEnv?.vars ?? {}) as Record<string, string>,
    collection: {},
    data: {},
    local: {},
  };

  const initialDescriptor = {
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

  // Phase 1: pre-request script.
  let preResult;
  if (input.preRequestScript?.trim()) {
    preResult = runPreRequestScript(
      input.preRequestScript,
      {
        method: initialDescriptor.method,
        url: initialDescriptor.url,
        headers: initialDescriptor.headers,
        body: initialDescriptor.body,
      },
      vars,
    );
    Object.assign(vars.global!, preResult.vars.global ?? {});
    Object.assign(vars.environment!, preResult.vars.environment ?? {});
    Object.assign(vars.collection!, preResult.vars.collection ?? {});
    Object.assign(vars.local!, preResult.vars.local ?? {});
    for (const [k, v] of Object.entries(preResult.headerOverrides)) {
      const idx = initialDescriptor.headers.findIndex((h) => h.key.toLowerCase() === k.toLowerCase());
      if (idx >= 0) initialDescriptor.headers[idx]!.value = v;
      else initialDescriptor.headers.push({ key: k, value: v, enabled: true });
    }
  }

  // Phase 2: interpolate {{vars}} and {{$dynamic}} into descriptor.
  const interpBag = {
    global: vars.global,
    collection: vars.collection,
    environment: vars.environment,
    data: vars.data,
    local: vars.local,
  };
  const interpolated = interpolate(initialDescriptor, interpBag);

  // Auto-attach stored cookies for this hostname.
  if (ws) {
    const cookieHeader = await buildCookieHeader(ws.id, interpolated.url);
    if (cookieHeader) {
      const idx = interpolated.headers.findIndex((h: any) => h.key.toLowerCase() === 'cookie');
      if (idx >= 0) {
        interpolated.headers[idx].value = `${interpolated.headers[idx].value}; ${cookieHeader}`;
      } else {
        interpolated.headers.push({ key: 'Cookie', value: cookieHeader, enabled: true });
      }
    }
  }

  // Phase 3: send request through proxy.
  const t0 = Date.now();
  const res = await fetch(`${env.PROXY_URL}/execute`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(interpolated),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Proxy ${res.status}: ${txt.slice(0, 500)}`);
  }
  const result = await res.json();
  const totalMs = Date.now() - t0;

  // Persist any Set-Cookie headers from response.
  if (ws) {
    const setCookies = (result.headers as Array<{ key: string; value: string }> | undefined)
      ?.filter((h) => h.key.toLowerCase() === 'set-cookie')
      .map((h) => h.value);
    if (setCookies && setCookies.length > 0) {
      await persistResponseCookies(ws.id, interpolated.url, setCookies);
    }
  }

  // Phase 4: test script.
  let testResult;
  const testTests: Array<{ name: string; passed: boolean; error?: string; durationMs?: number }> = [];
  let consoleLog: Array<{ level: 'log' | 'info' | 'warn' | 'error'; message: string; ts: number }> =
    preResult?.console ?? [];
  if (input.testScript?.trim()) {
    testResult = runTestScript(
      input.testScript,
      {
        method: interpolated.method,
        url: interpolated.url,
        headers: interpolated.headers,
        body: interpolated.body,
      },
      {
        status: result.status,
        headers: result.headers,
        bodyText: result.bodyText,
        contentType: result.contentType,
        responseTime: result.timing?.totalMs ?? totalMs,
      },
      vars,
    );
    testTests.push(...testResult.tests);
    consoleLog = [...consoleLog, ...testResult.console];

    // Persist env mutations from tests back to DB.
    if (activeEnv) {
      await db.environment.update({
        where: { id: activeEnv.id },
        data: { vars: testResult.vars.environment ?? activeEnv.vars },
      });
    }
    if (globals && ws) {
      await db.globals.update({
        where: { workspaceId: ws.id },
        data: { vars: testResult.vars.global ?? globals.vars },
      });
    }
  } else if (preResult && (activeEnv || (globals && ws))) {
    // Persist pre-request mutations even when there's no test script.
    if (activeEnv) {
      await db.environment.update({
        where: { id: activeEnv.id },
        data: { vars: preResult.vars.environment ?? activeEnv.vars },
      });
    }
    if (globals && ws) {
      await db.globals.update({
        where: { workspaceId: ws.id },
        data: { vars: preResult.vars.global ?? globals.vars },
      });
    }
  }

  // Best-effort history.
  try {
    if (ws) {
      await db.historyEntry.create({
        data: {
          userId: session.user.id,
          workspaceId: ws.id,
          requestSnapshot: interpolated,
          responseSnapshot: { ...result, tests: testTests, console: consoleLog },
          durationMs: totalMs,
        },
      });
    }
  } catch {
    // ignore
  }

  return { ...result, tests: testTests, console: consoleLog };
}
