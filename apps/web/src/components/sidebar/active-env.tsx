'use client';

import { useTransition } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Globe, ChevronDown, Check } from 'lucide-react';
import { activateEnvironment } from '@/app/actions/environments';

interface Env {
  id: string;
  name: string;
  isActive: boolean;
}

export function ActiveEnvSwitcher({ envs }: { envs: Env[] }) {
  const active = envs.find((e) => e.isActive);
  const [, start] = useTransition();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs transition hover:bg-muted"
        >
          <Globe className="size-3 text-muted-foreground" />
          <span>{active?.name ?? 'No environment'}</span>
          <ChevronDown className="size-3 text-muted-foreground" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="w-56 rounded-md border bg-card p-1 text-xs shadow-md"
        >
          <DropdownMenu.Label className="px-2 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">
            Environments
          </DropdownMenu.Label>
          <DropdownMenu.Item
            onSelect={() => start(() => activateEnvironment(null))}
            className="flex cursor-pointer items-center justify-between rounded px-2 py-1.5 transition hover:bg-muted data-[highlighted]:bg-muted"
          >
            <span className="text-muted-foreground">No environment</span>
            {!active && <Check className="size-3" />}
          </DropdownMenu.Item>
          {envs.map((e) => (
            <DropdownMenu.Item
              key={e.id}
              onSelect={() => start(() => activateEnvironment(e.id))}
              className="flex cursor-pointer items-center justify-between rounded px-2 py-1.5 transition hover:bg-muted data-[highlighted]:bg-muted"
            >
              <span>{e.name}</span>
              {e.id === active?.id && <Check className="size-3" />}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Item asChild>
            <a
              href="/app/environments"
              className="flex cursor-pointer items-center rounded px-2 py-1.5 transition hover:bg-muted data-[highlighted]:bg-muted"
            >
              Manage…
            </a>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
