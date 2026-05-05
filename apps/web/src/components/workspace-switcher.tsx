'use client';

import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronsUpDown, Plus, Check } from 'lucide-react';
import { useState } from 'react';

// TODO Phase 1: hydrate from server (workspace list)
const STUB = [
  { id: 'demo', name: 'Demo workspace' },
];

export function WorkspaceSwitcher() {
  const [active, setActive] = useState(STUB[0]?.id ?? '');
  const current = STUB.find((w) => w.id === active);

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="flex h-7 items-center gap-1.5 rounded px-2 text-sm transition hover:bg-muted"
        >
          <span className="font-medium">{current?.name ?? 'No workspace'}</span>
          <ChevronsUpDown className="size-3.5 text-muted-foreground" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="w-64 rounded-md border bg-card p-1 text-sm shadow-md"
        >
          <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
            Workspaces
          </DropdownMenu.Label>
          {STUB.map((w) => (
            <DropdownMenu.Item
              key={w.id}
              onSelect={() => setActive(w.id)}
              className="flex cursor-pointer items-center justify-between rounded px-2 py-1.5 transition hover:bg-muted data-[highlighted]:bg-muted"
            >
              <span>{w.name}</span>
              {w.id === active && <Check className="size-3.5 text-muted-foreground" />}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Item className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-muted-foreground transition hover:bg-muted data-[highlighted]:bg-muted">
            <Plus className="size-3.5" />
            <span>New workspace</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
