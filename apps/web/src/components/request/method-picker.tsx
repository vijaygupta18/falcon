'use client';

import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronDown } from 'lucide-react';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'COPY', 'LINK', 'UNLINK', 'PROPFIND'];

const COLOR: Record<string, string> = {
  GET: 'text-success',
  POST: 'text-yellow-500',
  PUT: 'text-blue-500',
  PATCH: 'text-cyan-500',
  DELETE: 'text-destructive',
};

export function MethodPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className={`inline-flex h-9 items-center gap-1 rounded-md border px-3 font-mono text-xs font-semibold ${COLOR[value] ?? 'text-foreground'}`}
        >
          {value}
          <ChevronDown className="size-3 text-muted-foreground" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={4}
          className="rounded-md border bg-card p-1 text-xs shadow-md"
        >
          {METHODS.map((m) => (
            <DropdownMenu.Item
              key={m}
              onSelect={() => onChange(m)}
              className={`cursor-pointer rounded px-2 py-1 font-mono font-semibold transition hover:bg-muted data-[highlighted]:bg-muted ${COLOR[m] ?? ''}`}
            >
              {m}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
