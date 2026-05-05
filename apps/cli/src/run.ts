import { promises as fs } from 'node:fs';
import { runPreRequestScript, runTestScript, type ScriptVarBag } from '@falcon/sandbox';

export interface RunRow {
  requestId: string;
  name: string;
  method: string;
  status: number;
  durationMs: number;
  tests: Array<{ name: string; passed: boolean; error?: string }>;
  error?: string;
}

interface RunOptions {
  iterationCount: number;
  delayMs: number;
  apiUrl: string;
  apiKey?: string;
  env?: string;
  data?: string;
  bail?: boolean;
}

interface RunFileOpts extends RunOptions {
  file: string;
}

interface RunCollectionOpts extends RunOptions {
  collectionId: string;
}

export async function runFile(opts: RunFileOpts) {
  const text = await fs.readFile(opts.file, 'utf8');
  const json = JSON.parse(text);
  // Accept Falcon-native or imported shape.
  const requests = flattenRequests(json);
  const env = opts.env ? await readEnv(opts.env) : {};
  return runRequests(requests, env, opts);
}

export async function runCollection(opts: RunCollectionOpts) {
  if (!opts.apiKey) throw new Error('Missing --api-key (or FALCON_API_KEY).');
  const res = await fetch(`${opts.apiUrl}/api/cli/run`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${opts.apiKey}`,
    },
    body: JSON.stringify({
      collectionId: opts.collectionId,
      iterations: opts.iterationCount,
      delayMs: opts.delayMs,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API error ${res.status}: ${body.slice(0, 300)}`);
  }
  return (await res.json()) as { results: RunRow[] };
}

function flattenRequests(json: any): any[] {
  const out: any[] = [];
  const walk = (nodes: any[]) => {
    for (const n of nodes ?? []) {
      if (n.kind === 'folder') walk(n.children);
      else if (n.request) out.push({ name: n.name, ...n.request, scripts: { pre: n.preRequestScript, test: n.testScript } });
    }
  };
  if (Array.isArray(json.children)) walk(json.children);
  if (Array.isArray(json.item)) walk(json.item.map((it: any) => convertPostmanItem(it)).flat());
  return out;
}

function convertPostmanItem(it: any): any[] {
  if (it.item) return it.item.map(convertPostmanItem).flat();
  return [
    {
      kind: 'request',
      name: it.name,
      request: {
        method: it.request?.method ?? 'GET',
        url: typeof it.request?.url === 'string' ? it.request.url : it.request?.url?.raw ?? '',
        headers: (it.request?.header ?? []).map((h: any) => ({
          key: h.key,
          value: h.value,
          enabled: !h.disabled,
        })),
        params: [],
        pathVars: [],
        body: it.request?.body
          ? { kind: 'RAW', language: 'json', text: it.request.body.raw ?? '' }
          : { kind: 'NONE' },
        auth: { type: 'NONE' },
        settings: {},
      },
      preRequestScript: it.event?.find((e: any) => e.listen === 'prerequest')?.script?.exec?.join('\n') ?? '',
      testScript: it.event?.find((e: any) => e.listen === 'test')?.script?.exec?.join('\n') ?? '',
    },
  ];
}

async function readEnv(arg: string): Promise<Record<string, string>> {
  try {
    const text = await fs.readFile(arg, 'utf8');
    return JSON.parse(text);
  } catch {
    return {};
  }
}

async function runRequests(
  requests: any[],
  env: Record<string, string>,
  opts: RunOptions,
): Promise<{ results: RunRow[] }> {
  const vars: ScriptVarBag = {
    global: {},
    collection: {},
    environment: { ...env },
    data: {},
    local: {},
  };
  const results: RunRow[] = [];
  for (let iter = 0; iter < opts.iterationCount; iter++) {
    for (const r of requests) {
      const row: RunRow = {
        requestId: r.id ?? r.name,
        name: r.name,
        method: r.method,
        status: 0,
        durationMs: 0,
        tests: [],
      };
      try {
        if (r.scripts?.pre?.trim()) {
          const out = runPreRequestScript(
            r.scripts.pre,
            { method: r.method, url: r.url, headers: r.headers ?? [] },
            vars,
          );
          Object.assign(vars.environment!, out.vars.environment ?? {});
          Object.assign(vars.global!, out.vars.global ?? {});
        }
        const interpUrl = interp(r.url, mergeVars(vars));
        const t0 = Date.now();
        const fetchHeaders = Object.fromEntries(
          (r.headers ?? [])
            .filter((h: any) => h.enabled !== false && h.key)
            .map((h: any) => [h.key, interp(h.value, mergeVars(vars))]),
        );
        let body: string | undefined;
        if (r.body?.kind === 'RAW') body = interp(r.body.text, mergeVars(vars));
        const res = await fetch(interpUrl, { method: r.method, headers: fetchHeaders, body });
        const responseText = await res.text();
        row.status = res.status;
        row.durationMs = Date.now() - t0;
        if (r.scripts?.test?.trim()) {
          const out = runTestScript(
            r.scripts.test,
            { method: r.method, url: interpUrl, headers: r.headers ?? [] },
            {
              status: res.status,
              headers: [...res.headers].map(([key, value]) => ({ key, value })),
              bodyText: responseText,
              contentType: res.headers.get('content-type') ?? undefined,
              responseTime: row.durationMs,
            },
            vars,
          );
          Object.assign(vars.environment!, out.vars.environment ?? {});
          row.tests = out.tests;
        }
      } catch (e) {
        row.error = (e as Error).message;
      }
      logRow(row);
      results.push(row);
      if (opts.bail && (row.error || row.tests.some((t) => !t.passed))) return { results };
      if (opts.delayMs > 0) await new Promise((r) => setTimeout(r, opts.delayMs));
    }
  }
  return { results };
}

function mergeVars(v: ScriptVarBag): Record<string, string> {
  return {
    ...(v.global ?? {}),
    ...(v.collection ?? {}),
    ...(v.environment ?? {}),
    ...(v.data ?? {}),
    ...(v.local ?? {}),
  };
}

function interp(s: string, vars: Record<string, string>): string {
  if (!s.includes('{{')) return s;
  return s.replace(/\{\{(.+?)\}\}/g, (_, k: string) => vars[k.trim()] ?? `{{${k}}}`);
}

function logRow(r: RunRow) {
  const ok = r.status >= 200 && r.status < 300 && r.tests.every((t) => t.passed);
  const mark = ok ? '\x1b[32m✓\x1b[0m' : '\x1b[31m✗\x1b[0m';
  process.stdout.write(`  ${mark} ${r.method.padEnd(6)} ${r.name} → ${r.status} (${r.durationMs}ms)\n`);
  for (const t of r.tests) {
    const tm = t.passed ? '\x1b[32m  ·\x1b[0m' : '\x1b[31m  ·\x1b[0m';
    process.stdout.write(`${tm} ${t.name}${t.error ? `  ${t.error}` : ''}\n`);
  }
  if (r.error) process.stdout.write(`    \x1b[31m${r.error}\x1b[0m\n`);
}
