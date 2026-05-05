'use client';

import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { LogOut, Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from 'next-themes';
import { signOutAction } from '@/app/actions/auth';

interface User {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export function UserMenu({ user }: { user: User }) {
  const { theme, setTheme } = useTheme();
  const initials = (user.name ?? user.email ?? '?')
    .split(/\s+/)
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="grid size-7 place-items-center overflow-hidden rounded-full border bg-muted text-xs font-medium"
          aria-label="Account menu"
        >
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.image} alt="" className="size-full object-cover" />
          ) : (
            initials
          )}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="w-56 rounded-md border bg-card p-1 text-sm shadow-md"
        >
          <div className="px-2 py-2">
            <div className="font-medium">{user.name ?? 'Anonymous'}</div>
            <div className="truncate text-xs text-muted-foreground">{user.email}</div>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
            Theme
          </DropdownMenu.Label>
          <ThemeItem icon={<Sun className="size-3.5" />} label="Light" active={theme === 'light'} onSelect={() => setTheme('light')} />
          <ThemeItem icon={<Moon className="size-3.5" />} label="Dark" active={theme === 'dark'} onSelect={() => setTheme('dark')} />
          <ThemeItem icon={<Monitor className="size-3.5" />} label="System" active={theme === 'system'} onSelect={() => setTheme('system')} />
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <form action={signOutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left transition hover:bg-muted"
            >
              <LogOut className="size-3.5" />
              <span>Sign out</span>
            </button>
          </form>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function ThemeItem({
  icon,
  label,
  active,
  onSelect,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <DropdownMenu.Item
      onSelect={onSelect}
      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 transition hover:bg-muted data-[highlighted]:bg-muted"
    >
      {icon}
      <span>{label}</span>
      {active && <span className="ml-auto text-xs text-muted-foreground">✓</span>}
    </DropdownMenu.Item>
  );
}
