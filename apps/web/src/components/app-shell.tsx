import {
  Folder,
  Globe,
  History as HistoryIcon,
  Server,
  Activity,
  FileCode2,
  Settings,
  Search,
  Plus,
  Cookie,
  Workflow,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { auth } from '@falcon/auth';
import { redirect } from 'next/navigation';
import { listCollections } from '@/app/actions/collections';
import { listEnvironments } from '@/app/actions/environments';
import { CollectionsTree } from './sidebar/collections-tree';
import { ActiveEnvSwitcher } from './sidebar/active-env';
import { PostbotButton } from './postbot/postbot-button';
import { UserMenu } from './user-menu';
import { WorkspaceSwitcher } from './workspace-switcher';
import { CommandPalette } from './command-palette';
import { ImportButton } from './sidebar/import-button';
import { SearchTrigger } from './sidebar/search-trigger';

interface User {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

const QUICK_NAV: Array<{ href: string; label: string; icon: typeof Folder; key: string }> = [
  { key: 'collections', href: '/app/collections', label: 'Collections', icon: Folder },
  { key: 'environments', href: '/app/environments', label: 'Environments', icon: Globe },
  { key: 'history', href: '/app/history', label: 'History', icon: HistoryIcon },
  { key: 'mocks', href: '/app/mocks', label: 'Mock servers', icon: Server },
  { key: 'monitors', href: '/app/monitors', label: 'Monitors', icon: Activity },
  { key: 'flows', href: '/app/flows', label: 'Flows', icon: Workflow },
  { key: 'specs', href: '/app/specs', label: 'API specs', icon: FileCode2 },
  { key: 'perf', href: '/app/perf', label: 'Perf testing', icon: Activity },
  { key: 'notebooks', href: '/app/notebooks', label: 'Notebooks', icon: BookOpen },
  { key: 'cookies', href: '/app/cookies', label: 'Cookies', icon: Cookie },
  { key: 'mrs', href: '/app/mrs', label: 'Merge requests', icon: Sparkles },
  { key: 'capture', href: '/app/capture', label: 'Capture', icon: Sparkles },
  { key: 'activity', href: '/app/activity', label: 'Activity', icon: Sparkles },
];

export async function AppShell({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const [collections, envInfo] = await Promise.all([listCollections(), listEnvironments()]);

  return (
    <div className="grid h-screen grid-cols-[280px_1fr] grid-rows-[48px_1fr] bg-background">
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
          <SearchTrigger />
        </div>
        <div className="flex items-center gap-2">
          <ActiveEnvSwitcher envs={envInfo.envs} />
          <PostbotButton />
          <UserMenu user={session.user as User} />
        </div>
      </header>

      <aside className="row-start-2 flex flex-col overflow-hidden border-r">
        <div className="flex-1 overflow-auto p-1">
          <div className="mb-2 flex items-center gap-1 px-2 pt-1">
            <ImportButton />
            <Link
              href="/app/r/new"
              className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <Plus className="size-3.5" />
              New request
            </Link>
          </div>
          <CollectionsTree collections={collections as any} />
        </div>
        <nav className="border-t p-1">
          {QUICK_NAV.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <item.icon className="size-4" />
              <span>{item.label}</span>
            </Link>
          ))}
          <Link
            href="/app/settings"
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <Settings className="size-4" />
            <span>Settings</span>
          </Link>
        </nav>
      </aside>

      <main className="row-start-2 overflow-hidden">
        <CommandPalette />
        {children}
      </main>
    </div>
  );
}
