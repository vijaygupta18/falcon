'use client';

import { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Upload, Loader2 } from 'lucide-react';
import { importBlob } from '@/app/actions/import';

export function ImportButton() {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'file' | 'paste'>('file');
  const [paste, setPaste] = useState('');

  const handleFile = async (file: File) => {
    setError(null);
    const text = await file.text();
    start(async () => {
      try {
        await importBlob({ kind: detectFromFilename(file.name), text });
        setOpen(false);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  const handlePaste = () => {
    setError(null);
    if (!paste.trim()) return;
    start(async () => {
      try {
        await importBlob({ kind: 'auto', text: paste });
        setPaste('');
        setOpen(false);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
          aria-label="Import"
        >
          <Upload className="size-3" />
          Import
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-[15vh] z-50 w-full max-w-lg -translate-x-1/2 rounded-xl border bg-card p-6 shadow-2xl">
          <Dialog.Title className="text-lg font-semibold">Import</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            Postman v2.1 / Insomnia v4 / OpenAPI 3.x / HAR / curl one-liner.
          </Dialog.Description>

          <div className="mt-4 flex gap-1 border-b text-xs">
            {(['file', 'paste'] as const).map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setTab(t)}
                className={
                  'border-b-2 px-3 py-2 transition ' +
                  (tab === t
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground')
                }
              >
                {t === 'file' ? 'Upload file' : 'Paste'}
              </button>
            ))}
          </div>

          {tab === 'file' ? (
            <label className="mt-4 grid h-32 cursor-pointer place-items-center rounded-md border border-dashed bg-muted/30 transition hover:bg-muted">
              <span className="text-sm text-muted-foreground">
                Drop a file or click to upload
              </span>
              <input
                type="file"
                accept=".json,.yaml,.yml,.har,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />
            </label>
          ) : (
            <textarea
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder="Paste curl command, Postman collection JSON, OpenAPI YAML…"
              className="mt-4 h-40 w-full resize-none rounded-md border bg-muted/30 p-3 font-mono text-xs outline-none focus:border-primary"
            />
          )}

          {error && (
            <div className="mt-3 rounded border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {pending && (
                <span className="flex items-center gap-1.5">
                  <Loader2 className="size-3 animate-spin" /> Importing…
                </span>
              )}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-9 rounded-md px-4 text-sm transition hover:bg-muted"
              >
                Cancel
              </button>
              {tab === 'paste' && (
                <button
                  type="button"
                  onClick={handlePaste}
                  disabled={pending || !paste.trim()}
                  className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  Import
                </button>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function detectFromFilename(name: string): 'auto' | 'postman' | 'insomnia' | 'openapi' | 'har' | 'curl' {
  const lower = name.toLowerCase();
  if (lower.endsWith('.har')) return 'har';
  if (lower.includes('postman')) return 'postman';
  if (lower.includes('insomnia')) return 'insomnia';
  if (lower.includes('openapi') || lower.includes('swagger')) return 'openapi';
  return 'auto';
}
