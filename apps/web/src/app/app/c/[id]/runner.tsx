'use client';

import { useState, useTransition } from 'react';
import { Play, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { runCollection } from '@/app/actions/runner';

interface RequestLite {
  id: string;
  name: string;
  method: string;
}

interface RunResultRow {
  requestId: string;
  name: string;
  method: string;
  status: number;
  durationMs: number;
  tests: Array<{ name: string; passed: boolean; error?: string }>;
  error?: string;
}

export function CollectionRunner({
  collectionId,
  requests,
}: {
  collectionId: string;
  requests: RequestLite[];
}) {
  const [iterations, setIterations] = useState(1);
  const [delayMs, setDelayMs] = useState(0);
  const [results, setResults] = useState<RunResultRow[]>([]);
  const [running, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = () => {
    setError(null);
    setResults([]);
    start(async () => {
      try {
        const out = await runCollection({ collectionId, iterations, delayMs });
        setResults(out);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  const passed = results.filter((r) => r.status >= 200 && r.status < 300).length;
  const totalTests = results.reduce((n, r) => n + r.tests.length, 0);
  const failedTests = results.reduce((n, r) => n + r.tests.filter((t) => !t.passed).length, 0);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Collection runner</h2>
          <p className="text-xs text-muted-foreground">
            Sequential, with active environment + scripts.
          </p>
        </div>
        <button
          type="button"
          onClick={run}
          disabled={running || requests.length === 0}
          className="inline-flex h-8 items-center gap-2 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          {running ? <Loader2 className="size-3 animate-spin" /> : <Play className="size-3" />}
          Run
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 border-b px-4 py-3 text-xs">
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">Iterations</span>
          <input
            type="number"
            min={1}
            max={1000}
            value={iterations}
            onChange={(e) => setIterations(Math.max(1, Number(e.target.value) || 1))}
            className="h-7 w-20 rounded border bg-muted/30 px-2 font-mono outline-none"
          />
        </label>
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">Delay (ms)</span>
          <input
            type="number"
            min={0}
            value={delayMs}
            onChange={(e) => setDelayMs(Math.max(0, Number(e.target.value) || 0))}
            className="h-7 w-20 rounded border bg-muted/30 px-2 font-mono outline-none"
          />
        </label>
      </div>

      {error && (
        <div className="border-b px-4 py-2 text-xs text-destructive">{error}</div>
      )}

      {results.length > 0 && (
        <div className="border-b px-4 py-2 text-xs">
          <span className="text-success">{passed}</span>
          <span className="text-muted-foreground"> / {results.length} requests</span>
          {totalTests > 0 && (
            <>
              <span className="mx-2 text-muted-foreground">·</span>
              <span className={failedTests ? 'text-destructive' : 'text-success'}>
                tests {totalTests - failedTests}/{totalTests}
              </span>
            </>
          )}
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {results.length === 0 && !running && (
          <div className="grid h-full place-items-center text-xs text-muted-foreground">
            {requests.length === 0
              ? 'Add requests to this collection, then run.'
              : 'Click Run to execute the collection.'}
          </div>
        )}
        <ul className="text-xs">
          {results.map((r, i) => (
            <li key={i} className="border-b">
              <div className="flex items-center gap-3 px-4 py-2">
                {r.status >= 200 && r.status < 300 ? (
                  <CheckCircle2 className="size-3.5 text-success" />
                ) : (
                  <AlertCircle className="size-3.5 text-destructive" />
                )}
                <span className="font-mono text-[10px] font-bold">{r.method}</span>
                <span className="flex-1 truncate">{r.name}</span>
                <span className="text-muted-foreground">{r.status || '—'}</span>
                <span className="text-muted-foreground">{r.durationMs} ms</span>
              </div>
              {r.error && (
                <div className="px-12 pb-2 font-mono text-[11px] text-destructive">{r.error}</div>
              )}
              {r.tests.length > 0 && (
                <ul className="px-12 pb-2">
                  {r.tests.map((t, j) => (
                    <li
                      key={j}
                      className={
                        'flex items-center gap-1.5 ' +
                        (t.passed ? 'text-muted-foreground' : 'text-destructive')
                      }
                    >
                      {t.passed ? '✓' : '✗'} {t.name}
                      {t.error && <span className="ml-2 text-[10px]">{t.error}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
