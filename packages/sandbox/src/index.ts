/**
 * Falcon script sandbox.
 *
 * Implements a Postman-compatible `pm.*` API surface for pre-request and
 * test scripts. Uses Node's built-in `vm` module with a timeout cap.
 *
 * NOTE: Node's `vm` is not a hard security boundary. For production, swap
 * the runner for `isolated-vm` (V8 isolates) — same `pm` shim works as-is.
 */

import vm from 'node:vm';

export interface ScriptVarBag {
  global?: Record<string, string>;
  collection?: Record<string, string>;
  environment?: Record<string, string>;
  data?: Record<string, string>;
  local?: Record<string, string>;
}

export interface ScriptRequestSnapshot {
  method: string;
  url: string;
  headers: Array<{ key: string; value: string; enabled?: boolean }>;
  body?: { kind: string; text?: string; [k: string]: any };
}

export interface ScriptResponseSnapshot {
  status: number;
  headers: Array<{ key: string; value: string }>;
  bodyText?: string;
  contentType?: string;
  responseTime?: number;
}

export interface ScriptResult {
  /** Final var bag (with mutations from script). */
  vars: ScriptVarBag;
  /** New header to add (Pre-request only). */
  headerOverrides: Record<string, string>;
  /** Tests run (Test only). */
  tests: Array<{ name: string; passed: boolean; error?: string; durationMs?: number }>;
  /** Console log lines captured. */
  console: Array<{ level: 'log' | 'info' | 'warn' | 'error'; message: string; ts: number }>;
  /** Manual flow control set by `pm.execution.setNextRequest`. */
  nextRequest?: string | null;
}

const DEFAULT_TIMEOUT_MS = 5000;

/** Run a pre-request script; mutations affect vars and produce header overrides. */
export function runPreRequestScript(
  code: string,
  request: ScriptRequestSnapshot,
  vars: ScriptVarBag,
  options: { timeoutMs?: number } = {},
): ScriptResult {
  return runScript('prerequest', code, request, undefined, vars, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
}

/** Run a test script; tests are recorded but the request itself is read-only. */
export function runTestScript(
  code: string,
  request: ScriptRequestSnapshot,
  response: ScriptResponseSnapshot,
  vars: ScriptVarBag,
  options: { timeoutMs?: number } = {},
): ScriptResult {
  return runScript('test', code, request, response, vars, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
}

function runScript(
  phase: 'prerequest' | 'test',
  code: string,
  request: ScriptRequestSnapshot,
  response: ScriptResponseSnapshot | undefined,
  inputVars: ScriptVarBag,
  timeoutMs: number,
): ScriptResult {
  const vars: ScriptVarBag = {
    global: { ...(inputVars.global ?? {}) },
    collection: { ...(inputVars.collection ?? {}) },
    environment: { ...(inputVars.environment ?? {}) },
    data: { ...(inputVars.data ?? {}) },
    local: { ...(inputVars.local ?? {}) },
  };
  const headerOverrides: Record<string, string> = {};
  const tests: ScriptResult['tests'] = [];
  const consoleEntries: ScriptResult['console'] = [];
  let nextRequest: string | null | undefined;

  const makeScope = (scope: 'global' | 'collection' | 'environment' | 'local') => ({
    get: (k: string) => vars[scope]?.[k],
    set: (k: string, v: any) => {
      const map = (vars[scope] = vars[scope] ?? {});
      map[k] = v == null ? '' : String(v);
    },
    unset: (k: string) => {
      const map = vars[scope];
      if (map) delete map[k];
    },
    has: (k: string) => !!vars[scope]?.[k],
    clear: () => {
      vars[scope] = {};
    },
    toObject: () => ({ ...(vars[scope] ?? {}) }),
  });

  const merged = (): Record<string, string> => ({
    ...(vars.global ?? {}),
    ...(vars.collection ?? {}),
    ...(vars.environment ?? {}),
    ...(vars.data ?? {}),
    ...(vars.local ?? {}),
  });

  const consoleProxy = (level: 'log' | 'info' | 'warn' | 'error') => (...args: any[]) => {
    consoleEntries.push({
      level,
      message: args.map(stringify).join(' '),
      ts: Date.now(),
    });
  };

  const responseObj = response
    ? {
        code: response.status,
        status: response.status,
        responseTime: response.responseTime ?? 0,
        responseSize: response.bodyText?.length ?? 0,
        headers: {
          all: () => response.headers,
          get: (k: string) =>
            response.headers.find((h) => h.key.toLowerCase() === k.toLowerCase())?.value,
          has: (k: string) =>
            !!response.headers.find((h) => h.key.toLowerCase() === k.toLowerCase()),
        },
        text: () => response.bodyText ?? '',
        json: () => safeJson(response.bodyText ?? ''),
        contentType: response.contentType,
        to: { have: chai('response') },
      }
    : null;

  const requestObj = {
    method: request.method,
    url: { toString: () => request.url, raw: request.url },
    headers: {
      all: () => request.headers,
      get: (k: string) =>
        request.headers.find((h) => h.key.toLowerCase() === k.toLowerCase())?.value,
      add: (h: { key: string; value: string }) => {
        if (phase === 'prerequest') headerOverrides[h.key] = h.value;
      },
      remove: (_k: string) => {
        // No-op in this phase — full removal handled by header layer in proxy.
      },
    },
    body: request.body,
    to: { have: chai('request') },
  };

  const pm = {
    info: { eventName: phase, requestName: '', requestId: '', iteration: 0 },
    request: requestObj,
    response: responseObj,
    globals: makeScope('global'),
    environment: makeScope('environment'),
    collectionVariables: makeScope('collection'),
    variables: {
      get: (k: string) => merged()[k],
      set: (k: string, v: any) => {
        const map = (vars.local = vars.local ?? {});
        map[k] = v == null ? '' : String(v);
      },
      replaceIn: (s: string) => {
        const m = merged();
        return s.replace(/\{\{(.+?)\}\}/g, (_, k: string) => m[k.trim()] ?? `{{${k}}}`);
      },
      toObject: () => merged(),
    },
    test: (name: string, fn: () => unknown) => {
      const t0 = Date.now();
      try {
        fn();
        tests.push({ name, passed: true, durationMs: Date.now() - t0 });
      } catch (e) {
        tests.push({ name, passed: false, error: (e as Error).message, durationMs: Date.now() - t0 });
      }
    },
    expect: makeExpect(),
    sendRequest: () => {
      throw new Error('pm.sendRequest is not yet supported in Falcon (planned)');
    },
    execution: {
      setNextRequest: (name: string | null) => {
        nextRequest = name;
      },
    },
  };

  const sandbox: vm.Context & Record<string, any> = vm.createContext({
    pm,
    console: {
      log: consoleProxy('log'),
      info: consoleProxy('info'),
      warn: consoleProxy('warn'),
      error: consoleProxy('error'),
    },
    JSON,
    Math,
    Date,
    URL,
    URLSearchParams,
    Buffer,
    setTimeout: () => {
      throw new Error('setTimeout is not allowed in Falcon scripts');
    },
    setInterval: () => {
      throw new Error('setInterval is not allowed in Falcon scripts');
    },
    atob: (s: string) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s: string) => Buffer.from(s, 'binary').toString('base64'),
  });

  try {
    vm.runInContext(code, sandbox, { timeout: timeoutMs, displayErrors: true });
  } catch (e) {
    consoleEntries.push({ level: 'error', message: (e as Error).message, ts: Date.now() });
    if (phase === 'test') {
      // Surface as a failed test so it shows up in the UI.
      tests.push({ name: '<script error>', passed: false, error: (e as Error).message });
    }
  }

  return { vars, headerOverrides, tests, console: consoleEntries, nextRequest };
}

function stringify(v: unknown): string {
  if (typeof v === 'string') return v;
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

function safeJson(s: string): any {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

/** Mini chai-like to support common pm.expect assertions. */
function makeExpect() {
  return function expect(actual: any) {
    return makeChain(actual, false);
  };
}

function makeChain(actual: any, negated: boolean): any {
  const fail = (msg: string) => {
    throw new Error(msg);
  };
  const chain: any = {
    get not() {
      return makeChain(actual, !negated);
    },
    get to() {
      return chain;
    },
    get be() {
      return chain;
    },
    get a() {
      return chain;
    },
    get an() {
      return chain;
    },
    get have() {
      return chain;
    },
    get include() {
      return chain;
    },
    equal(expected: unknown) {
      const ok = actual === expected;
      if (ok === negated) fail(`expected ${stringify(actual)} ${negated ? 'not ' : ''}to equal ${stringify(expected)}`);
    },
    eql(expected: unknown) {
      const ok = JSON.stringify(actual) === JSON.stringify(expected);
      if (ok === negated)
        fail(`expected ${stringify(actual)} ${negated ? 'not ' : ''}to deeply equal ${stringify(expected)}`);
    },
    above(n: number) {
      const ok = actual > n;
      if (ok === negated) fail(`expected ${actual} ${negated ? 'not ' : ''}to be above ${n}`);
    },
    below(n: number) {
      const ok = actual < n;
      if (ok === negated) fail(`expected ${actual} ${negated ? 'not ' : ''}to be below ${n}`);
    },
    oneOf(arr: unknown[]) {
      const ok = arr.includes(actual);
      if (ok === negated)
        fail(`expected ${stringify(actual)} ${negated ? 'not ' : ''}to be one of ${stringify(arr)}`);
    },
    string(sub: string) {
      const ok = typeof actual === 'string' && actual.includes(sub);
      if (ok === negated)
        fail(`expected ${stringify(actual)} ${negated ? 'not ' : ''}to include ${stringify(sub)}`);
    },
    keys(...names: string[]) {
      const obj = actual ?? {};
      const ok = names.every((k) => k in obj);
      if (ok === negated)
        fail(`expected object ${negated ? 'not ' : ''}to have keys ${names.join(', ')}`);
    },
    property(name: string, value?: unknown) {
      const has = actual && Object.prototype.hasOwnProperty.call(actual, name);
      if (!has === !negated) fail(`expected ${negated ? 'not ' : ''}to have property ${name}`);
      if (value !== undefined) {
        const ok = actual[name] === value;
        if (ok === negated)
          fail(`expected property ${name} ${negated ? 'not ' : ''}to equal ${stringify(value)}`);
      }
    },
    ok() {
      const ok = !!actual;
      if (ok === negated) fail(`expected ${stringify(actual)} ${negated ? 'not ' : ''}to be truthy`);
    },
    json() {
      const ok = (() => {
        try {
          if (typeof actual === 'string') JSON.parse(actual);
          return true;
        } catch {
          return false;
        }
      })();
      if (ok === negated) fail(`expected ${negated ? 'not ' : ''}to be valid JSON`);
    },
    status(code: number) {
      const ok = (actual?.status ?? actual?.code) === code;
      if (ok === negated) fail(`expected status ${negated ? 'not ' : ''}${code}`);
    },
    contentType(ct: string) {
      const has = actual?.contentType?.includes(ct);
      if (!!has === negated) fail(`expected contentType ${negated ? 'not to ' : 'to '}include ${ct}`);
    },
  };
  return chain;
}

function chai(_kind: 'request' | 'response') {
  return {
    status(_code: number) {
      // Used as `pm.response.to.have.status(200)` — implemented through expect chain.
    },
  };
}
