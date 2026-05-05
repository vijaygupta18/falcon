'use client';

import { useTransition } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronsUpDown, Plus, Check } from 'lucide-react';
import { createWorkspace } from '@/app/actions/workspace-admin-create';
import { switchWorkspace } from '@/app/actions/workspace-switch';
import { useRouter } from 'next/navigation';

interface Workspace {
  id: string;
  name: string;
  org: string;
}

export function WorkspaceSwitcherClient({
  workspaces,
  activeId,
}: {
  workspaces: Workspace[];
  activeId: string;
}) {
  const current = workspaces.find((w) => w.id === activeId) ?? workspaces[0];
  const router = useRouter();
  const [, start] = useTransition();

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
          className="w-72 rounded-md border bg-card p-1 text-sm shadow-md"
        >
          <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
            Workspaces
          </DropdownMenu.Label>
          {workspaces.length === 0 && (
            <div className="px-2 py-3 text-xs text-muted-foreground">
              No workspaces yet.
            </div>
          )}
          {workspaces.map((w) => (
            <DropdownMenu.Item
              key={w.id}
              onSelect={() => {
                if (w.id !== activeId) {
                  start(async () => {
                    await switchWorkspace(w.id);
                    router.refresh();
                  });
                }
              }}
              className="flex cursor-pointer items-center justify-between rounded px-2 py-1.5 transition hover:bg-muted data-[highlighted]:bg-muted"
            >
              <div className="flex-1">
                <div>{w.name}</div>
                <div className="text-[10px] text-muted-foreground">{w.org}</div>
              </div>
              {w.id === activeId && <Check className="size-3.5 text-muted-foreground" />}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Item
            onSelect={(e) => {
              e.preventDefault();
              const name = window.prompt('Workspace name?', 'New workspace');
              if (!name) return;
              start(async () => {
                await createWorkspace(name);
                router.refresh();
              });
            }}
            className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-muted-foreground transition hover:bg-muted data-[highlighted]:bg-muted"
          >
            <Plus className="size-3.5" />
            <span>New workspace</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
