'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, Workflow, Play, Trash2, Loader2 } from 'lucide-react';
import { createFlow, deleteFlow, runFlow, saveFlowGraph } from '@/app/actions/flows';

interface FlowRow {
  id: string;
  name: string;
  graph: { nodes: any[]; edges: any[] };
  updatedAt: string;
}

interface CollectionLite {
  id: string;
  name: string;
  requests: { id: string; name: string; method: string }[];
}

export function FlowsView({
  flows,
  collections,
}: {
  flows: FlowRow[];
  collections: CollectionLite[];
}) {
  const router = useRouter();
  const [active, setActive] = useState<string | null>(flows[0]?.id ?? null);
  const [steps, setSteps] = useState<Array<{ id: string; requestId: string; condition?: string }>>(
    (flows[0]?.graph?.nodes as any[])?.map((n) => ({ id: n.id, requestId: n.requestId })) ?? [],
  );
  const [running, start] = useTransition();
  const [results, setResults] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const flow = flows.find((f) => f.id === active);
  const allRequests = collections.flatMap((c) =>
    c.requests.map((r) => ({ ...r, collectionName: c.name })),
  );

  const addStep = () => {
    if (allRequests.length === 0) {
      setError('No saved requests yet — save one first.');
      return;
    }
    setSteps((s) => [
      ...s,
      { id: crypto.randomUUID(), requestId: allRequests[0]!.id },
    ]);
  };

  const updateStep = (id: string, patch: any) =>
    setSteps((s) => s.map((step) => (step.id === id ? { ...step, ...patch } : step)));

  const removeStep = (id: string) => setSteps((s) => s.filter((step) => step.id !== id));

  const handleSave = () => {
    if (!flow) return;
    start(async () => {
      await saveFlowGraph(flow.id, {
        nodes: steps.map((s) => ({ id: s.id, kind: 'REQUEST', requestId: s.requestId })),
        edges: steps.slice(0, -1).map((s, i) => ({ from: s.id, to: steps[i + 1]!.id })),
      });
      router.refresh();
    });
  };

  const handleRun = () => {
    if (!flow) return;
    setError(null);
    setResults(null);
    start(async () => {
      try {
        const out = await runFlow(flow.id);
        setResults(out);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  return (
    <div className="grid h-full grid-cols-[260px_1fr]">
      <aside className="overflow-auto border-r p-1">
        <div className="flex items-center justify-between px-2 py-2 text-xs font-medium text-muted-foreground">
          <span>Flows</span>
          <button
            type="button"
            onClick={async () => {
              const name = window.prompt('Flow name?', 'New flow');
              if (!name) return;
              const f = await createFlow(name);
              setActive(f.id);
              setSteps([]);
              router.refresh();
            }}
            className="rounded p-0.5 hover:bg-muted hover:text-foreground"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
        {flows.length === 0 && (
          <div className="px-2 py-3 text-xs text-muted-foreground">
            No flows yet. Create one — chain requests with conditions.
          </div>
        )}
        {flows.map((f) => (
          <div key={f.id} className="flex items-center">
          <button
            type="button"
            onClick={() => {
              setActive(f.id);
              setSteps((f.graph.nodes ?? []).map((n: any) => ({ id: n.id, requestId: n.requestId })));
            }}
            className={
              'flex flex-1 items-center gap-2 rounded px-2 py-1.5 text-sm transition hover:bg-muted ' +
              (f.id === active ? 'bg-muted font-medium' : 'text-muted-foreground')
            }
          >
            <Workflow className="size-3.5" />
            <span className="flex-1 truncate text-left">{f.name}</span>
          </button>
          <Link
            href={`/app/flows/${f.id}`}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Open canvas"
          >
            ↗
          </Link>
          </div>
        ))}
      </aside>

      <main className="flex h-full flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <h1 className="text-sm font-semibold">{flow?.name ?? 'Flows'}</h1>
            <p className="text-xs text-muted-foreground">
              Linear pipeline: each step runs the next on success. State carries through.
            </p>
          </div>
          {flow && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleSave}
                className="h-8 rounded-md border px-3 text-xs hover:bg-muted"
              >
                Save
              </button>
              <button
                type="button"
                onClick={handleRun}
                disabled={running || steps.length === 0}
                className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
              >
                {running ? <Loader2 className="size-3 animate-spin" /> : <Play className="size-3" />}
                Run
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm(`Delete "${flow.name}"?`)) {
                    await deleteFlow(flow.id);
                    setActive(null);
                    router.refresh();
                  }
                }}
                className="rounded p-1.5 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          )}
        </div>

        {!flow ? (
          <div className="grid flex-1 place-items-center text-sm text-muted-foreground">
            Pick or create a flow.
          </div>
        ) : (
          <div className="flex flex-1 overflow-hidden">
            <div className="flex-1 overflow-auto p-4">
              {steps.length === 0 ? (
                <button
                  type="button"
                  onClick={addStep}
                  className="block w-full rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground transition hover:bg-muted"
                >
                  + Add first step
                </button>
              ) : (
                <ol className="space-y-2">
                  {steps.map((s, i) => {
                    const r = allRequests.find((rq) => rq.id === s.requestId);
                    return (
                      <li
                        key={s.id}
                        className="flex items-center gap-2 rounded-md border bg-card p-3"
                      >
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-bold">
                          {i + 1}
                        </span>
                        <select
                          value={s.requestId}
                          onChange={(e) => updateStep(s.id, { requestId: e.target.value })}
                          className="h-8 flex-1 rounded border bg-transparent px-2 text-sm"
                        >
                          {allRequests.map((req) => (
                            <option key={req.id} value={req.id}>
                              {req.method} · {req.collectionName} / {req.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => removeStep(s.id)}
                          className="rounded p-1 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </li>
                    );
                  })}
                  <li>
                    <button
                      type="button"
                      onClick={addStep}
                      className="block w-full rounded-md border border-dashed py-2 text-xs text-muted-foreground transition hover:bg-muted"
                    >
                      + Add step
                    </button>
                  </li>
                </ol>
              )}
              {error && (
                <div className="mt-3 rounded border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive">
                  {error}
                </div>
              )}
              {results && (
                <div className="mt-4 rounded-md border bg-muted/20 p-3 text-xs">
                  <div className="mb-2 font-medium">Run results</div>
                  <ol className="space-y-1.5">
                    {results.map((r, i) => (
                      <li key={i} className="flex items-center gap-2">
                        {r.error ? (
                          <span className="text-destructive">✗</span>
                        ) : (
                          <span className="text-success">✓</span>
                        )}
                        <span className="font-mono">
                          {r.method} {r.name}
                        </span>
                        <span className="text-muted-foreground">{r.status}</span>
                        <span className="ml-auto text-muted-foreground">{r.durationMs} ms</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
