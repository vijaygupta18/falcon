'use client';

import { Search } from 'lucide-react';

export function SearchTrigger() {
  return (
    <button
      type="button"
      className="flex h-8 w-full max-w-md items-center gap-2 rounded-md border bg-muted/30 px-3 text-sm text-muted-foreground transition hover:bg-muted"
      onClick={() => document.dispatchEvent(new CustomEvent('open-command-palette'))}
    >
      <Search className="size-3.5" />
      <span>Search or jump to…</span>
      <kbd className="ml-auto rounded border bg-background/60 px-1.5 py-0.5 font-mono text-[10px]">
        ⌘K
      </kbd>
    </button>
  );
}
