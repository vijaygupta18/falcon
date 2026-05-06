'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Play, BookOpen, FileText, Send, Loader2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { CodeEditor } from '@/components/request/code-editor';
import { createNotebook, deleteNotebook, runNotebookCell, saveNotebook } from '@/app/actions/notebooks';

interface Cell {
  id: string;
  kind: 'MARKDOWN' | 'REQUEST';
  content?: string;
  requestId?: string;
}

interface Notebook {
  id: string;
  name: string;
  cells: Cell[];
  updatedAt: string;
}

interface CollectionLite {
  id: string;
  name: string;
  requests: { id: string; name: string; method: string }[];
}

export function NotebooksView({
  notebooks,
  collections,
}: {
  notebooks: Notebook[];
  collections: CollectionLite[];
}) {
  const router = useRouter();
  const [active, setActive] = useState<string | null>(notebooks[0]?.id ?? null);
  const current = notebooks.find((n) => n.id === active);
  const [cells, setCells] = useState<Cell[]>(current?.cells ?? []);
  const [outputs, setOutputs] = useState<Record<string, any>>({});
  const [, start] = useTransition();
  const allRequests = collections.flatMap((c) => c.requests.map((r) => ({ ...r, collection: c.name })));

  const addCell = (kind: 'MARKDOWN' | 'REQUEST') =>
    setCells((c) => [...c, { id: crypto.randomUUID(), kind, content: kind === 'MARKDOWN' ? '## New section\n\nWrite markdown here…' : '', requestId: kind === 'REQUEST' ? allRequests[0]?.id : undefined }]);

  const updateCell = (id: string, patch: Partial<Cell>) =>
    setCells((c) => c.map((cell) => (cell.id === id ? { ...cell, ...patch } : cell)));

  const removeCell = (id: string) => setCells((c) => c.filter((x) => x.id !== id));

  const handleSave = () => {
    if (!current) return;
    start(async () => {
      await saveNotebook(current.id, cells);
      router.refresh();
    });
  };

  const runCell = async (id: string) => {
    const cell = cells.find((c) => c.id === id);
    if (!cell || cell.kind !== 'REQUEST' || !cell.requestId) return;
    setOutputs((o) => ({ ...o, [id]: { loading: true } }));
    const out = await runNotebookCell(cell.requestId);
    setOutputs((o) => ({ ...o, [id]: out }));
  };

  return (
    <div className="grid h-full grid-cols-[260px_1fr]">
      <aside className="overflow-auto border-r p-1">
        <div className="flex items-center justify-between px-2 py-2 text-xs font-medium text-muted-foreground">
          <span>Notebooks</span>
          <button
            type="button"
            onClick={async () => {
              const name = window.prompt('Notebook name?', 'My runbook');
              if (!name) return;
              const n = await createNotebook(name);
              setActive(n.id);
              setCells([]);
              router.refresh();
            }}
            className="rounded p-0.5 hover:bg-muted hover:text-foreground"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
        {notebooks.length === 0 && (
          <div className="px-2 py-3 text-xs text-muted-foreground">
            No notebooks. Create one — interleave markdown with runnable requests.
          </div>
        )}
        {notebooks.map((n) => (
          <button
            type="button"
            key={n.id}
            onClick={() => {
              setActive(n.id);
              setCells(n.cells);
              setOutputs({});
            }}
            className={
              'flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm transition hover:bg-muted ' +
              (n.id === active ? 'bg-muted font-medium' : 'text-muted-foreground')
            }
          >
            <BookOpen className="size-3.5" />
            <span className="flex-1 truncate text-left">{n.name}</span>
          </button>
        ))}
      </aside>

      <main className="flex h-full flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h1 className="text-sm font-semibold">{current?.name ?? 'Notebooks'}</h1>
          {current && (
            <div className="flex items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => addCell('MARKDOWN')}
                className="inline-flex h-7 items-center gap-1 rounded-md border px-2 hover:bg-muted"
              >
                <FileText className="size-3" /> + Markdown
              </button>
              <button
                type="button"
                onClick={() => addCell('REQUEST')}
                disabled={allRequests.length === 0}
                className="inline-flex h-7 items-center gap-1 rounded-md border px-2 hover:bg-muted disabled:opacity-50"
              >
                <Send className="size-3" /> + Request
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex h-7 items-center rounded-md border px-3 hover:bg-muted"
              >
                Save
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm(`Delete "${current.name}"?`)) {
                    await deleteNotebook(current.id);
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
        <div className="flex-1 overflow-auto p-6">
          {!current ? (
            <div className="grid h-full place-items-center text-sm text-muted-foreground">
              Pick or create a notebook.
            </div>
          ) : cells.length === 0 ? (
            <div className="grid h-full place-items-center text-sm text-muted-foreground">
              <div>
                <BookOpen className="mx-auto mb-2 size-8 opacity-50" />
                <div>Empty notebook. Add a markdown or request cell.</div>
              </div>
            </div>
          ) : (
            <ol className="mx-auto max-w-3xl space-y-3">
              {cells.map((cell, i) => (
                <li key={cell.id} className="group rounded-md border bg-card">
                  <div className="flex items-center justify-between border-b px-3 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                    <span>
                      {i + 1}. {cell.kind === 'MARKDOWN' ? 'Markdown' : 'Request'}
                    </span>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                      {cell.kind === 'REQUEST' && (
                        <button
                          type="button"
                          onClick={() => runCell(cell.id)}
                          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                          title="Run"
                        >
                          <Play className="size-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeCell(cell.id)}
                        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  </div>
                  {cell.kind === 'MARKDOWN' ? (
                    <details>
                      <summary className="cursor-pointer px-3 py-1 text-[10px] text-muted-foreground hover:bg-muted/30">
                        edit source
                      </summary>
                      <textarea
                        value={cell.content ?? ''}
                        onChange={(e) => updateCell(cell.id, { content: e.target.value })}
                        className="size-full min-h-[100px] resize-y border-y bg-muted/30 p-3 font-mono text-xs outline-none"
                      />
                    </details>
                  ) : null}
                  {cell.kind === 'MARKDOWN' && (
                    <article className="prose prose-sm prose-neutral dark:prose-invert max-w-none px-4 py-3">
                      <ReactMarkdown>{cell.content ?? ''}</ReactMarkdown>
                    </article>
                  )}
                  {cell.kind === 'REQUEST' && (
                    <div className="space-y-2 p-3">
                      <select
                        value={cell.requestId ?? ''}
                        onChange={(e) => updateCell(cell.id, { requestId: e.target.value })}
                        className="h-8 w-full rounded border bg-muted/30 px-2 text-sm"
                      >
                        {allRequests.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.method} · {r.collection} / {r.name}
                          </option>
                        ))}
                      </select>
                      {outputs[cell.id]?.loading && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Loader2 className="size-3 animate-spin" /> running…
                        </div>
                      )}
                      {outputs[cell.id] && !outputs[cell.id].loading && (
                        <pre className="max-h-60 overflow-auto rounded bg-muted/30 p-2 text-[11px]">
                          {JSON.stringify(outputs[cell.id], null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </main>
    </div>
  );
}
