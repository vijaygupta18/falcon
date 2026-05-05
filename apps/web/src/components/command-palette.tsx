'use client';

import { Command } from 'cmdk';
import { useEffect, useState } from 'react';
import { Send, Folder, Globe, Server, Activity, Workflow, Settings } from 'lucide-react';
import { useRouter } from 'next/navigation';

const ITEMS: Array<{ id: string; label: string; group: string; href: string; Icon: typeof Send }> = [
  { id: 'new-request', label: 'New request', group: 'Create', href: '/app', Icon: Send },
  { id: 'new-collection', label: 'New collection', group: 'Create', href: '/app/collections', Icon: Folder },
  { id: 'new-env', label: 'New environment', group: 'Create', href: '/app/environments', Icon: Globe },
  { id: 'go-collections', label: 'Collections', group: 'Go to', href: '/app/collections', Icon: Folder },
  { id: 'go-environments', label: 'Environments', group: 'Go to', href: '/app/environments', Icon: Globe },
  { id: 'go-mocks', label: 'Mock servers', group: 'Go to', href: '/app/mocks', Icon: Server },
  { id: 'go-monitors', label: 'Monitors', group: 'Go to', href: '/app/monitors', Icon: Activity },
  { id: 'go-flows', label: 'Flows', group: 'Go to', href: '/app/flows', Icon: Workflow },
  { id: 'go-settings', label: 'Settings', group: 'Go to', href: '/app/settings', Icon: Settings },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    document.addEventListener('keydown', onKey);
    document.addEventListener('open-command-palette', onOpen);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('open-command-palette', onOpen);
    };
  }, []);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-start justify-center bg-black/40 px-6 pt-[18vh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <Command
        className="w-full max-w-xl rounded-lg border bg-card shadow-2xl"
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
      >
        <Command.Input
          placeholder="Type a command or search…"
          className="h-12 w-full border-b bg-transparent px-4 text-sm outline-none placeholder:text-muted-foreground"
        />
        <Command.List className="max-h-80 overflow-auto p-1">
          <Command.Empty className="px-3 py-6 text-center text-sm text-muted-foreground">
            No matches.
          </Command.Empty>
          {Array.from(new Set(ITEMS.map((i) => i.group))).map((group) => (
            <Command.Group
              key={group}
              heading={group}
              className="px-1 py-1 text-xs text-muted-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1"
            >
              {ITEMS.filter((i) => i.group === group).map((i) => (
                <Command.Item
                  key={i.id}
                  onSelect={() => {
                    router.push(i.href);
                    setOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm aria-selected:bg-muted"
                >
                  <i.Icon className="size-3.5 text-muted-foreground" />
                  <span>{i.label}</span>
                </Command.Item>
              ))}
            </Command.Group>
          ))}
        </Command.List>
      </Command>
    </div>
  );
}
