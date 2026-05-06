'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Play, Loader2, Gauge } from 'lucide-react';
import { runPerf } from '@/app/actions/perf';

interface CollectionLite {
  id: string;
  name: string;
  requests: { id: string; name: string; method: string; url: string }[];
}

interface PerfRunRow {
  id: string;
  name: string;
  status: string;
  latencyP50: number;
  latencyP95: number;
  latencyP99: number;
  errRate: number;
  startedAt: string;
  finishedAt: string | null;
}

export function PerfView({
  collections,
  recent,
}: {
  collections: CollectionLite[];
  recent: PerfRunRow[];
}) {
  const router = useRouter();
  const allRequests = collections.flatMap((c) =>
    c.requests.map((r) => ({ ...r, collection: c.id, collectionName: c.name })),
  );
  const [requestId, setRequestId] = useState(allRequests[0]?.id ?? '');
  const [vus, setVus] = useState(10);
  const [durationMs, setDurationMs] = useState(10_000);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{
    p50: number; p95: number; p99: number; errRate: number; total: number; rps: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = () => {
    if (!requestId) return;
    setResult(null);
    setError(null);
    start(async () => {
      try {
        const out = await runPerf({ requestId, vus, durationMs });
        setResult(out);
        router.refresh();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  return (
    <div className="grid h-full grid-cols-[1fr_360px]">
      <div className="flex flex-col overflow-hidden border-r">
        <div className="border-b px-4 py-3">
          <h1 className="text-sm font-semibold">Performance test</h1>
          <p className="text-xs text-muted-foreground">
            Concurrent virtual users hammer one request, measure latency + error rate.
          </p>
        </div>
        <div className="flex-1 overflow-auto p-4">
          <div className="space-y-3">
            <Field label="Request">
              <select
                value={requestId}
                onChange={(e) => setRequestId(e.target.value)}
                className="h-9 w-full rounded-md border bg-muted/30 px-2 text-sm"
              >
                {allRequests.length === 0 && <option value="">No saved requests</option>}
                {allRequests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.method} · {r.collectionName} / {r.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Virtual users">
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={vus}
                  onChange={(e) => setVus(Math.max(1, Number(e.target.value) || 1))}
                  className="h-9 w-full rounded-md border bg-muted/30 px-2 font-mono outline-none"
                />
              </Field>
              <Field label="Duration (ms)">
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={durationMs}
                  onChange={(e) => setDurationMs(Math.max(1000, Number(e.target.value) || 1000))}
                  className="h-9 w-full rounded-md border bg-muted/30 px-2 font-mono outline-none"
                />
              </Field>
            </div>
            <button
              type="button"
              onClick={run}
              disabled={pending || !requestId}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-3.5" />}
              Run perf test
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {error}
            </div>
          )}

          {result && (
            <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
              <Stat label="Total" value={result.total} unit="reqs" />
              <Stat label="RPS" value={result.rps.toFixed(1)} />
              <Stat label="p50" value={result.p50} unit="ms" />
              <Stat label="p95" value={result.p95} unit="ms" />
              <Stat label="p99" value={result.p99} unit="ms" />
              <Stat
                label="Error rate"
                value={(result.errRate * 100).toFixed(1)}
                unit="%"
                bad={result.errRate > 0.01}
              />
            </div>
          )}
        </div>
      </div>

      <aside className="overflow-auto p-4">
        <h2 className="mb-2 text-[10px] uppercase tracking-wide text-muted-foreground">
          Recent runs
        </h2>
        {recent.length === 0 ? (
          <div className="rounded border border-dashed py-6 text-center text-xs text-muted-foreground">
            <Gauge className="mx-auto mb-1 size-5 opacity-50" /> No runs yet.
          </div>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {recent.map((r) => (
              <li key={r.id} className="rounded border p-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{r.name}</span>
                  <span className="text-muted-foreground">
                    {new Date(r.startedAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-3 text-[10px] text-muted-foreground">
                  <span>p50 {r.latencyP50.toFixed(0)}ms</span>
                  <span>p95 {r.latencyP95.toFixed(0)}ms</span>
                  <span>p99 {r.latencyP99.toFixed(0)}ms</span>
                  <span>err {(r.errRate * 100).toFixed(1)}%</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

function Stat({ label, value, unit, bad }: { label: string; value: number | string; unit?: string; bad?: boolean }) {
  return (
    <div className="rounded-md border bg-card p-3">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={'mt-0.5 text-lg font-semibold ' + (bad ? 'text-destructive' : '')}>
        {value} <span className="text-xs text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}
