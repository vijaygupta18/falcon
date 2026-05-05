'use client';

import { useState, useTransition } from 'react';
import { Plus, Server, Trash2, Copy, Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createMock, deleteMock } from '@/app/actions/mocks';

interface MockRow {
  id: string;
  name: string;
  subdomainSlug: string;
  collectionName: string;
  hits: number;
  createdAt: string;
}

export function MocksView({
  mockBase,
  mocks,
  collections,
}: {
  mockBase: string;
  mocks: MockRow[];
  collections: { id: string; name: string; requestCount: number }[];
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [collectionId, setCollectionId] = useState(collections[0]?.id ?? '');
  const [, start] = useTransition();
  const [copied, setCopied] = useState<string | null>(null);

  const copyUrl = async (slug: string) => {
    const url = `http://${slug}.${mockBase}:3003`;
    await navigator.clipboard.writeText(url);
    setCopied(slug);
    setTimeout(() => setCopied(null), 1200);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h1 className="text-sm font-semibold">Mock servers</h1>
          <p className="text-xs text-muted-foreground">
            Public URL serves saved Examples from the chosen collection.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          disabled={collections.length === 0}
          className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          <Plus className="size-3" />
          New mock
        </button>
      </div>

      {creating && (
        <div className="border-b bg-muted/20 px-4 py-3">
          <div className="grid grid-cols-[1fr_1fr_auto] gap-2 text-xs">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name"
              className="h-8 rounded border bg-background px-2 outline-none"
            />
            <select
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
              className="h-8 rounded border bg-background px-2 outline-none"
            >
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.requestCount})
                </option>
              ))}
            </select>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() =>
                  start(async () => {
                    if (!name.trim() || !collectionId) return;
                    await createMock({ name: name.trim(), collectionId });
                    setName('');
                    setCreating(false);
                    router.refresh();
                  })
                }
                className="h-8 rounded bg-primary px-3 text-xs text-primary-foreground"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="h-8 rounded px-3 text-xs hover:bg-muted"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {mocks.length === 0 ? (
        <div className="grid flex-1 place-items-center text-sm text-muted-foreground">
          {collections.length === 0
            ? 'Create a collection with examples first.'
            : 'No mocks yet.'}
        </div>
      ) : (
        <ul className="flex-1 overflow-auto text-xs">
          {mocks.map((m) => (
            <li key={m.id} className="flex items-center gap-3 border-b px-4 py-3">
              <Server className="size-4 text-muted-foreground" />
              <div className="flex-1">
                <div className="font-medium">{m.name}</div>
                <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                  <span>http://{m.subdomainSlug}.{mockBase}:3003</span>
                  <button
                    type="button"
                    onClick={() => copyUrl(m.subdomainSlug)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {copied === m.subdomainSlug ? (
                      <Check className="size-3" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                  </button>
                </div>
              </div>
              <span className="text-muted-foreground">{m.collectionName}</span>
              <span className="text-muted-foreground">{m.hits} hits</span>
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm(`Delete mock "${m.name}"?`)) {
                    await deleteMock(m.id);
                    router.refresh();
                  }
                }}
                className="rounded p-1 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
        Local dev: add <code className="rounded bg-background px-1">127.0.0.1 *.{mockBase}</code> to <code className="rounded bg-background px-1">/etc/hosts</code> (or use a wildcard plugin) to resolve mock subdomains.
      </div>
    </div>
  );
}
