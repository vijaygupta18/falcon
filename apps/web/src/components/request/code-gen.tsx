'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useMemo, useState } from 'react';
import { GENERATORS, generate } from '@falcon/codegen';
import { Copy, Check } from 'lucide-react';

export function CodeGenDialog({
  open,
  onOpenChange,
  request,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  request: any;
}) {
  const [genId, setGenId] = useState('curl');
  const [copied, setCopied] = useState(false);

  const code = useMemo(() => {
    if (!open) return '';
    try {
      return generate(genId, request);
    } catch (e) {
      return `// generation failed: ${(e as Error).message}`;
    }
  }, [open, genId, request]);

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-[10vh] z-50 grid h-[80vh] w-[min(900px,90vw)] -translate-x-1/2 grid-cols-[200px_1fr] overflow-hidden rounded-xl border bg-card shadow-2xl">
          <Dialog.Title className="sr-only">Code generation</Dialog.Title>
          <div className="overflow-auto border-r p-1">
            <div className="px-2 py-2 text-[10px] uppercase tracking-wide text-muted-foreground">
              Languages
            </div>
            {GENERATORS.map((g) => (
              <button
                type="button"
                key={g.id}
                onClick={() => setGenId(g.id)}
                className={
                  'flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs transition hover:bg-muted ' +
                  (genId === g.id ? 'bg-muted font-medium' : 'text-muted-foreground')
                }
              >
                <span>{g.label}</span>
                <span className="text-[9px] uppercase text-muted-foreground/70">{g.language}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-col">
            <div className="flex items-center justify-between border-b px-3 py-2 text-xs">
              <span className="font-medium">{GENERATORS.find((g) => g.id === genId)?.label}</span>
              <button
                type="button"
                onClick={copy}
                className="inline-flex h-7 items-center gap-1 rounded-md border px-2 transition hover:bg-muted"
              >
                {copied ? (
                  <>
                    <Check className="size-3" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="size-3" /> Copy
                  </>
                )}
              </button>
            </div>
            <pre className="flex-1 overflow-auto whitespace-pre-wrap p-4 font-mono text-xs">
              {code}
            </pre>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
