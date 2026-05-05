'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2, AlertCircle, Loader2, BookmarkPlus, Copy, Check } from 'lucide-react';
import { saveAsExample } from '@/app/actions/examples';

const TABS = ['Pretty', 'Raw', 'Headers', 'Cookies', 'Tests', 'Console'] as const;

export function ResponsePanel({
  response,
  error,
  pending,
  requestId,
  requestSnapshot,
}: {
  response: any | null;
  error: string | null;
  pending: boolean;
  requestId?: string;
  requestSnapshot?: any;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Pretty');
  const [copied, setCopied] = useState(false);
  const [savingExample, startSave] = useTransition();
  const [savedToast, setSavedToast] = useState<string | null>(null);

  if (pending && !response) {
    return (
      <div className="grid h-full place-items-center text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" />
          Sending request…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid h-full place-items-center px-6 text-center text-sm">
        <div>
          <AlertCircle className="mx-auto mb-2 size-6 text-destructive" />
          <div className="font-medium">Failed to send</div>
          <pre className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">{error}</pre>
        </div>
      </div>
    );
  }

  if (!response) {
    return (
      <div className="grid h-full place-items-center text-sm text-muted-foreground">
        Send the request to see the response.
      </div>
    );
  }

  const status: number = response.status;
  const ok = status >= 200 && status < 300;
  const sizeBytes: number = response.bodyBytes ?? 0;
  const totalMs: number = response.timing?.totalMs ?? response._clientMs ?? 0;
  const ttfb: number | undefined = response.timing?.ttfbMs;
  const ct: string = response.contentType ?? '';
  const isJson = ct.includes('json');
  const tests = response.tests ?? [];
  const consoleEntries = response.console ?? [];
  const passed = tests.filter((t: any) => t.passed).length;
  const failed = tests.length - passed;
  const cookies = parseCookies(response.headers ?? []);

  let pretty = response.bodyText ?? '';
  if (isJson) {
    try {
      pretty = JSON.stringify(JSON.parse(pretty), null, 2);
    } catch {
      // leave raw
    }
  }

  const copyBody = async () => {
    await navigator.clipboard.writeText(response.bodyText ?? '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const handleSaveExample = () => {
    if (!requestId) return;
    const name = window.prompt('Example name?', `${status} response`);
    if (!name) return;
    startSave(async () => {
      try {
        await saveAsExample({
          requestId,
          name,
          request: requestSnapshot ?? {},
          response,
        });
        setSavedToast('Saved as example');
        setTimeout(() => setSavedToast(null), 1800);
      } catch (e) {
        setSavedToast(`Failed: ${(e as Error).message}`);
        setTimeout(() => setSavedToast(null), 2400);
      }
    });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          {ok ? (
            <CheckCircle2 className="size-3.5 text-success" />
          ) : (
            <AlertCircle className="size-3.5 text-destructive" />
          )}
          <span className={ok ? 'text-success' : 'text-destructive'}>{status}</span>
        </div>
        <span className="text-muted-foreground">{totalMs} ms</span>
        {ttfb != null && <span className="text-muted-foreground">TTFB {ttfb} ms</span>}
        <span className="text-muted-foreground">{formatBytes(sizeBytes)}</span>
        {tests.length > 0 && (
          <span className={failed ? 'text-destructive' : 'text-success'}>
            tests {passed}/{tests.length}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {savedToast && <span className="text-[11px] text-success">{savedToast}</span>}
          <button
            type="button"
            onClick={copyBody}
            className="inline-flex h-6 items-center gap-1 rounded border px-1.5 text-[11px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
            title="Copy body"
          >
            {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
          </button>
          {requestId && (
            <button
              type="button"
              onClick={handleSaveExample}
              disabled={savingExample}
              className="inline-flex h-6 items-center gap-1 rounded border px-1.5 text-[11px] text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
              title="Save as example (used by mocks)"
            >
              <BookmarkPlus className="size-3" />
              Save example
            </button>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1 border-b px-2">
        {TABS.map((t) => (
          <button
            type="button"
            key={t}
            onClick={() => setTab(t)}
            className={
              'border-b-2 px-3 py-1.5 text-xs transition ' +
              (tab === t
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground')
            }
          >
            {t}
            {t === 'Tests' && tests.length > 0 && (
              <span className={`ml-1 rounded px-1 ${failed ? 'bg-destructive/20 text-destructive' : 'bg-success/20 text-success'}`}>
                {tests.length}
              </span>
            )}
            {t === 'Cookies' && cookies.length > 0 && (
              <span className="ml-1 rounded bg-muted px-1 text-muted-foreground">{cookies.length}</span>
            )}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-auto">
        {tab === 'Pretty' && (
          <pre className="whitespace-pre-wrap p-3 font-mono text-xs">{pretty}</pre>
        )}
        {tab === 'Raw' && (
          <pre className="whitespace-pre-wrap p-3 font-mono text-xs">{response.bodyText ?? ''}</pre>
        )}
        {tab === 'Headers' && (
          <table className="w-full text-xs">
            <tbody>
              {(response.headers ?? []).map((h: any, i: number) => (
                <tr key={i} className="border-b">
                  <td className="px-3 py-1.5 align-top font-mono text-muted-foreground">{h.key}</td>
                  <td className="px-3 py-1.5 font-mono">{h.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'Cookies' &&
          (cookies.length === 0 ? (
            <div className="grid h-full place-items-center text-xs text-muted-foreground">
              No Set-Cookie headers in this response.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead className="text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="border-b px-3 py-1.5 text-left">Name</th>
                  <th className="border-b px-3 py-1.5 text-left">Value</th>
                  <th className="border-b px-3 py-1.5 text-left">Path</th>
                  <th className="border-b px-3 py-1.5 text-left">Expires</th>
                  <th className="border-b px-3 py-1.5 text-left">Flags</th>
                </tr>
              </thead>
              <tbody>
                {cookies.map((c, i) => (
                  <tr key={i} className="border-b">
                    <td className="px-3 py-1.5 font-mono">{c.name}</td>
                    <td className="px-3 py-1.5 font-mono">{c.value}</td>
                    <td className="px-3 py-1.5 font-mono text-muted-foreground">{c.path ?? '/'}</td>
                    <td className="px-3 py-1.5 text-muted-foreground">{c.expires ?? '—'}</td>
                    <td className="px-3 py-1.5 text-muted-foreground">{c.flags.join(' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        {tab === 'Tests' &&
          (tests.length === 0 ? (
            <div className="grid h-full place-items-center text-xs text-muted-foreground">
              No tests defined for this request.
            </div>
          ) : (
            <ul className="text-xs">
              {tests.map((t: any, i: number) => (
                <li key={i} className="flex items-start gap-2 border-b px-3 py-2">
                  {t.passed ? (
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
                  ) : (
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                  )}
                  <div className="flex-1">
                    <div>{t.name}</div>
                    {t.error && (
                      <div className="mt-0.5 font-mono text-[11px] text-destructive">{t.error}</div>
                    )}
                  </div>
                  {t.durationMs != null && (
                    <span className="text-muted-foreground">{t.durationMs} ms</span>
                  )}
                </li>
              ))}
            </ul>
          ))}
        {tab === 'Console' &&
          (consoleEntries.length === 0 ? (
            <div className="grid h-full place-items-center text-xs text-muted-foreground">
              Console output appears here. Use <code className="mx-1">console.log</code> in your scripts.
            </div>
          ) : (
            <ul className="font-mono text-[11px]">
              {consoleEntries.map((c: any, i: number) => (
                <li
                  key={i}
                  className={
                    'border-b px-3 py-1 ' +
                    (c.level === 'error'
                      ? 'text-destructive'
                      : c.level === 'warn'
                        ? 'text-yellow-500'
                        : 'text-foreground')
                  }
                >
                  <span className="text-muted-foreground">[{c.level}] </span>
                  {c.message}
                </li>
              ))}
            </ul>
          ))}
      </div>
    </div>
  );
}

interface ParsedCookie {
  name: string;
  value: string;
  path?: string;
  expires?: string;
  flags: string[];
}

function parseCookies(headers: Array<{ key: string; value: string }>): ParsedCookie[] {
  const out: ParsedCookie[] = [];
  for (const h of headers) {
    if (h.key.toLowerCase() !== 'set-cookie') continue;
    // Set-Cookie can be multiple values comma-separated, but commas occur inside Expires too.
    // Simplest: split on `, ` only when followed by a key-like pattern.
    const parts = h.value.split(/,(?=\s*[A-Za-z0-9_-]+=)/);
    for (const part of parts) {
      const segs = part.split(';').map((s) => s.trim());
      const first = segs.shift() ?? '';
      const eq = first.indexOf('=');
      if (eq < 0) continue;
      const cookie: ParsedCookie = {
        name: first.slice(0, eq),
        value: first.slice(eq + 1),
        flags: [],
      };
      for (const s of segs) {
        const lower = s.toLowerCase();
        if (lower.startsWith('path=')) cookie.path = s.slice(5);
        else if (lower.startsWith('expires=')) cookie.expires = s.slice(8);
        else if (lower.startsWith('max-age=')) cookie.flags.push(s);
        else if (lower.startsWith('domain=')) cookie.flags.push(s);
        else if (lower) cookie.flags.push(s);
      }
      out.push(cookie);
    }
  }
  return out;
}

function formatBytes(n: number): string {
  if (!n) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
