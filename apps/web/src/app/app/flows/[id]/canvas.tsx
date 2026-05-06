'use client';

import { useCallback, useMemo, useState, useTransition } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type EdgeChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Save, Play, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { runFlow, saveFlowGraph } from '@/app/actions/flows';

interface CollectionLite {
  id: string;
  name: string;
  requests: { id: string; name: string; method: string }[];
}

const NODE_TYPES = [
  { kind: 'REQUEST', label: 'Request' },
  { kind: 'CONDITION', label: 'Condition' },
  { kind: 'DELAY', label: 'Delay (ms)' },
  { kind: 'PARSE', label: 'Parse JSON' },
] as const;

export function FlowCanvas({
  flow,
  collections,
}: {
  flow: { id: string; name: string; graph: { nodes: any[]; edges: any[] } };
  collections: CollectionLite[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [results, setResults] = useState<any[] | null>(null);
  const allRequests = useMemo(
    () => collections.flatMap((c) => c.requests.map((r) => ({ ...r, collection: c.name }))),
    [collections],
  );

  const initialNodes: Node[] = (flow.graph.nodes ?? []).map((n: any, i: number) => ({
    id: n.id,
    position: n.position ?? { x: 100 + i * 220, y: 100 },
    data: { label: nodeLabel(n, allRequests), kind: n.kind, requestId: n.requestId, condition: n.condition, delay: n.delay },
    type: 'default',
  }));
  const initialEdges: Edge[] = (flow.graph.edges ?? []).map((e: any, i: number) => ({
    id: e.id ?? `e${i}`,
    source: e.from ?? e.source,
    target: e.to ?? e.target,
  }));

  const [nodes, setNodes] = useState<Node[]>(initialNodes);
  const [edges, setEdges] = useState<Edge[]>(initialEdges);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => setNodes((nds) => applyNodeChanges(changes, nds)),
    [],
  );
  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    [],
  );
  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [],
  );

  const addNode = (kind: string) => {
    const id = crypto.randomUUID();
    let data: any = { kind, label: kind };
    if (kind === 'REQUEST' && allRequests[0]) {
      data = { kind, requestId: allRequests[0].id, label: `${allRequests[0].method} ${allRequests[0].name}` };
    }
    setNodes((n) => [...n, {
      id,
      type: 'default',
      position: { x: 200 + n.length * 40, y: 200 + (n.length % 5) * 40 },
      data,
    }]);
  };

  const handleSave = () =>
    start(async () => {
      await saveFlowGraph(flow.id, {
        nodes: nodes.map((n) => ({
          id: n.id,
          position: n.position,
          kind: (n.data as any).kind,
          requestId: (n.data as any).requestId,
          condition: (n.data as any).condition,
          delay: (n.data as any).delay,
        })),
        edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target })),
      });
      router.refresh();
    });

  const handleRun = () =>
    start(async () => {
      await handleSave();
      const out = await runFlow(flow.id);
      setResults(out);
    });

  return (
    <div className="grid h-full grid-rows-[auto_1fr]">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h1 className="text-sm font-semibold">{flow.name}</h1>
        <div className="flex items-center gap-1 text-xs">
          {NODE_TYPES.map((t) => (
            <button
              key={t.kind}
              type="button"
              onClick={() => addNode(t.kind)}
              className="inline-flex h-7 items-center gap-1 rounded-md border px-2 hover:bg-muted"
            >
              <Plus className="size-3" /> {t.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleSave}
            disabled={pending}
            className="ml-2 inline-flex h-7 items-center gap-1 rounded-md border px-3 hover:bg-muted"
          >
            <Save className="size-3" /> Save
          </button>
          <button
            type="button"
            onClick={handleRun}
            disabled={pending || nodes.length === 0}
            className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-3 text-primary-foreground"
          >
            <Play className="size-3" /> Run
          </button>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_280px] overflow-hidden">
        <div className="relative">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            colorMode="dark"
            fitView
          >
            <Background />
            <MiniMap pannable zoomable />
            <Controls />
          </ReactFlow>
        </div>

        <aside className="overflow-auto border-l p-3 text-xs">
          <h2 className="mb-2 text-[10px] uppercase tracking-wide text-muted-foreground">Run output</h2>
          {!results ? (
            <div className="text-muted-foreground">Click Run to execute the flow.</div>
          ) : (
            <ul className="space-y-1.5">
              {results.map((r, i) => (
                <li key={i} className="rounded border p-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">
                      {r.error ? '✗' : '✓'} {r.name}
                    </span>
                    <span className="text-muted-foreground">{r.status}</span>
                  </div>
                  {r.error && <div className="mt-1 text-destructive">{r.error}</div>}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}

function nodeLabel(n: any, requests: { id: string; name: string; method: string }[]) {
  if (n.kind === 'REQUEST') {
    const r = requests.find((rq) => rq.id === n.requestId);
    return r ? `${r.method} ${r.name}` : 'Request (missing)';
  }
  if (n.kind === 'CONDITION') return `if ${n.condition ?? '…'}`;
  if (n.kind === 'DELAY') return `wait ${n.delay ?? 100} ms`;
  if (n.kind === 'PARSE') return `parse JSON`;
  return n.kind;
}
