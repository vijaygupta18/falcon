'use client';

import { type ReactNode } from 'react';
import {
  Send,
  Folder,
  Globe,
  History as HistoryIcon,
  Server,
  Activity,
  Workflow,
  FileCode2,
  Settings,
  Plus,
  Search,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/cn';
import { UserMenu } from './user-menu';
import { WorkspaceSwitcher } from './workspace-switcher';

interface User {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

const NAV: Array<{ href: string; label: string; icon: typeof Send; key: string }> = [
  { key: 'collections', href: '/app/collections', label: 'Collections', icon: Folder },
  { key: 'environments', href: '/app/environments', label: 'Environments', icon: Globe },
  { key: 'history', href: '/app/history', label: 'History', icon: HistoryIcon },
  { key: 'mocks', href: '/app/mocks', label: 'Mock servers', icon: Server },
  { key: 'monitors', href: '/app/monitors', label: 'Monitors', icon: Activity },
  { key: 'flows', href: '/app/flows', label: 'Flows', icon: Workflow },
  { key: 'apis', href: '/app/apis', label: 'API specs', icon: FileCode2 },
];

export function AppShell({ user, children }: { user: User; children: ReactNode }) {
  return (
    <div className="grid h-screen grid-cols-[260px_1fr] grid-rows-[48px_1fr] bg-background">
      {/* Top bar */}
      <header className="col-span-2 flex items-center justify-between border-b px-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-1.5">
            <div className="size-5 rounded bg-primary" />
            <span className="text-sm font-semibold tracking-tight">Falcon</span>
          </div>
          <span className="text-muted-foreground/40">/</span>
          <WorkspaceSwitcher />
        </div>
        <div className="flex flex-1 justify-center px-6">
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
        </div>
        <UserMenu user={user} />
      </header>

      {/* Sidebar */}
      <aside className="row-start-2 flex flex-col border-r">
        <nav className="flex-1 overflow-auto p-2">
          <div className="mb-1 flex items-center justify-between px-2 py-1.5 text-xs font-medium text-muted-foreground">
            <span>Workspace</span>
            <button
              type="button"
              className="rounded p-0.5 hover:bg-muted"
              aria-label="New collection"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
          {NAV.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition',
                'hover:bg-muted hover:text-foreground',
              )}
            >
              <item.icon className="size-4" />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="border-t p-2">
          <Link
            href="/app/settings"
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <Settings className="size-4" />
            <span>Settings</span>
          </Link>
        </div>
      </aside>

      {/* Main */}
      <main className="row-start-2 overflow-auto">{children}</main>
    </div>
  );
}
