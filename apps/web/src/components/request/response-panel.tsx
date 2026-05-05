'use client';

import { useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

const TABS = ['Pretty', 'Raw', 'Headers', 'Tests', 'Console'] as const;

export function ResponsePanel({
  response,
  error,
  pending,
}: {
  response: any | null;
  error: string | null;
  pending: boolean;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Pretty');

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

  let pretty = response.bodyText ?? '';
  if (isJson) {
    try {
      pretty = JSON.stringify(JSON.parse(pretty), null, 2);
    } catch {
      // leave raw
    }
  }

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
        <span className="ml-auto truncate text-muted-foreground" title={ct}>
          {ct}
        </span>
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
        {tab === 'Tests' && (
          tests.length === 0 ? (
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
          )
        )}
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

function formatBytes(n: number): string {
  if (!n) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
