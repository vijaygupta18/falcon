'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { FileCode2, Plus, Trash2, Loader2 } from 'lucide-react';
import { CodeEditor } from '@/components/request/code-editor';
import { createSpec, deleteSpec, syncSpecToCollection, updateSpec } from '@/app/actions/specs';

interface Spec {
  id: string;
  name: string;
  type: string;
  version: string;
  source: string;
  updatedAt: string;
}

export function SpecsView({ specs }: { specs: Spec[] }) {
  const router = useRouter();
  const [activeId, setActiveId] = useState(specs[0]?.id ?? '');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [syncing, start] = useTransition();
  const [toast, setToast] = useState<string | null>(null);

  const current = specs.find((s) => s.id === activeId);

  const startEdit = () => {
    if (!current) return;
    setEditing(current.id);
    setDraft(current.source);
  };

  const save = () =>
    start(async () => {
      if (!current) return;
      await updateSpec(current.id, draft);
      setEditing(null);
      router.refresh();
      setToast('Saved');
      setTimeout(() => setToast(null), 1200);
    });

  const sync = () =>
    start(async () => {
      if (!current) return;
      try {
        const r = await syncSpecToCollection(current.id);
        setToast(`Synced — ${r.requestCount} requests in collection`);
        setTimeout(() => setToast(null), 2400);
        router.refresh();
      } catch (e) {
        setToast(`Failed: ${(e as Error).message}`);
        setTimeout(() => setToast(null), 3000);
      }
    });

  return (
    <div className="grid h-full grid-cols-[260px_1fr]">
      <aside className="overflow-auto border-r p-1">
        <div className="flex items-center justify-between px-2 py-2 text-xs font-medium text-muted-foreground">
          <span>API specs</span>
          <button
            type="button"
            onClick={async () => {
              const name = window.prompt('Spec name?', 'My API');
              if (!name) return;
              const s = await createSpec(name);
              setActiveId(s.id);
              router.refresh();
            }}
            className="rounded p-0.5 hover:bg-muted hover:text-foreground"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
        {specs.length === 0 && (
          <div className="px-2 py-3 text-xs text-muted-foreground">
            No specs. Drop an OpenAPI YAML/JSON via the sidebar Import button — auto-creates a spec + collection.
          </div>
        )}
        {specs.map((s) => (
          <button
            type="button"
            key={s.id}
            onClick={() => setActiveId(s.id)}
            className={
              'flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm transition hover:bg-muted ' +
              (s.id === activeId ? 'bg-muted font-medium' : 'text-muted-foreground')
            }
          >
            <FileCode2 className="size-3.5" />
            <span className="flex-1 truncate text-left">{s.name}</span>
            <span className="text-[9px] uppercase text-muted-foreground/70">{s.type}</span>
          </button>
        ))}
      </aside>

      <main className="flex h-full flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <h1 className="text-sm font-semibold">{current?.name ?? 'API specs'}</h1>
            {current && (
              <p className="text-xs text-muted-foreground">
                {current.type} · v{current.version} · updated{' '}
                {new Date(current.updatedAt).toLocaleString()}
              </p>
            )}
          </div>
          {current && (
            <div className="flex items-center gap-2">
              {toast && <span className="text-xs text-success">{toast}</span>}
              {editing ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="h-8 rounded-md px-3 text-xs hover:bg-muted"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
                  >
                    Save
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={sync}
                    disabled={syncing}
                    className="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-xs hover:bg-muted disabled:opacity-50"
                  >
                    {syncing && <Loader2 className="size-3 animate-spin" />}
                    Sync to collection
                  </button>
                  <button
                    type="button"
                    onClick={startEdit}
                    className="h-8 rounded-md border px-3 text-xs hover:bg-muted"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (window.confirm(`Delete spec "${current.name}"?`)) {
                        await deleteSpec(current.id);
                        setActiveId('');
                        router.refresh();
                      }
                    }}
                    className="rounded p-1.5 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        {!current ? (
          <div className="grid flex-1 place-items-center text-sm text-muted-foreground">
            Pick a spec or create one.
          </div>
        ) : (
          <div className="flex-1 overflow-hidden">
            <CodeEditor
              value={editing ? draft : current.source}
              onChange={setDraft}
              language="plaintext"
              readOnly={!editing}
            />
          </div>
        )}
      </main>
    </div>
  );
}
