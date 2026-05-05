'use client';

import { useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

const TABS = ['Pretty', 'Raw', 'Headers', 'Cookies'] as const;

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
        {tab === 'Cookies' && (
          <div className="grid h-full place-items-center text-xs text-muted-foreground">
            Cookie viewer — next phase.
          </div>
        )}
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
