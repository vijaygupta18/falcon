'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Key, Plus, Trash2, Copy, Check } from 'lucide-react';
import { createApiKey, revokeApiKey } from '@/app/actions/api-keys';

interface KeyRow {
  id: string;
  name: string;
  lastUsedAt: string | null;
  createdAt: string;
}

export function ApiKeysSection({ keys }: { keys: KeyRow[] }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [issued, setIssued] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [, start] = useTransition();

  const handleCreate = () =>
    start(async () => {
      if (!name.trim()) return;
      const k = await createApiKey(name.trim());
      setIssued(k.token);
      setName('');
      router.refresh();
    });

  const copy = async () => {
    if (!issued) return;
    await navigator.clipboard.writeText(issued);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <section className="rounded-xl border bg-card p-6">
      <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
        <Key className="size-4" />
        API keys
      </h2>
      <p className="mb-4 text-xs text-muted-foreground">
        Used by the <code className="rounded bg-muted px-1">falcon</code> CLI:{' '}
        <code className="rounded bg-muted px-1">FALCON_API_KEY=… falcon run …</code>
      </p>

      {issued && (
        <div className="mb-4 rounded-md border border-success/40 bg-success/5 p-3 text-xs">
          <div className="font-medium text-success">Save this token now — you won't see it again.</div>
          <div className="mt-2 flex items-center gap-2">
            <code className="block flex-1 truncate rounded bg-background px-2 py-1.5 font-mono">
              {issued}
            </code>
            <button
              type="button"
              onClick={copy}
              className="inline-flex h-7 items-center gap-1 rounded border bg-background px-2"
            >
              {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setIssued(null)}
            className="mt-2 text-[10px] text-muted-foreground underline"
          >
            dismiss
          </button>
        </div>
      )}

      <div className="mb-4 flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="CI key, laptop, etc."
          className="h-9 flex-1 rounded-md border bg-muted/30 px-3 text-sm outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={handleCreate}
          disabled={!name.trim()}
          className="inline-flex h-9 items-center gap-1 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          <Plus className="size-3" /> Create
        </button>
      </div>

      {keys.length === 0 ? (
        <div className="rounded border border-dashed py-4 text-center text-xs text-muted-foreground">
          No keys yet.
        </div>
      ) : (
        <ul className="divide-y text-xs">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-3 py-2">
              <div className="flex-1">
                <div className="font-medium">{k.name}</div>
                <div className="text-muted-foreground">
                  last used: {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : 'never'}
                  {' · '}created: {new Date(k.createdAt).toLocaleDateString()}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm(`Revoke key "${k.name}"?`)) {
                    await revokeApiKey(k.id);
                    router.refresh();
                  }
                }}
                className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
