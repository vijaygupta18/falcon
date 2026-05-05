'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2, Cookie as CookieIcon } from 'lucide-react';
import { clearCookieJar, setCookies } from '@/app/actions/cookies';

interface Jar {
  id: string;
  domain: string;
  cookies: Array<{ name: string; value: string; path?: string; expires?: string }>;
  updatedAt: string;
}

export function CookiesView({ jars }: { jars: Jar[] }) {
  const router = useRouter();
  const [active, setActive] = useState(jars[0]?.id ?? '');
  const current = jars.find((j) => j.id === active);

  return (
    <div className="grid h-full grid-cols-[260px_1fr]">
      <aside className="overflow-auto border-r p-1">
        <div className="px-2 py-2 text-xs font-medium text-muted-foreground">Domains</div>
        {jars.length === 0 && (
          <div className="px-2 py-3 text-xs text-muted-foreground">
            No cookies yet. Send a request that sets cookies; they'll persist here.
          </div>
        )}
        {jars.map((j) => (
          <button
            type="button"
            key={j.id}
            onClick={() => setActive(j.id)}
            className={
              'flex w-full items-center justify-between rounded px-2 py-1.5 text-sm transition hover:bg-muted ' +
              (j.id === active ? 'bg-muted font-medium' : 'text-muted-foreground')
            }
          >
            <span className="flex items-center gap-2 truncate">
              <CookieIcon className="size-3.5" />
              {j.domain}
            </span>
            <span className="text-[10px] text-muted-foreground">{j.cookies.length}</span>
          </button>
        ))}
      </aside>

      <main className="flex h-full flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <h1 className="text-sm font-semibold">{current?.domain ?? 'Cookies'}</h1>
            <p className="text-xs text-muted-foreground">
              Auto-attached on send when host matches. Edit/clear per-domain.
            </p>
          </div>
          {current && (
            <button
              type="button"
              onClick={async () => {
                if (window.confirm(`Clear all cookies for ${current.domain}?`)) {
                  await clearCookieJar(current.id);
                  router.refresh();
                }
              }}
              className="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground transition hover:bg-muted hover:text-destructive"
            >
              <Trash2 className="size-3" /> Clear domain
            </button>
          )}
        </div>
        {!current ? (
          <div className="grid flex-1 place-items-center text-sm text-muted-foreground">
            Pick a domain from the left.
          </div>
        ) : current.cookies.length === 0 ? (
          <div className="grid flex-1 place-items-center text-sm text-muted-foreground">
            No cookies stored for this domain.
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead className="text-[10px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="border-b px-3 py-1.5 text-left">Name</th>
                <th className="border-b px-3 py-1.5 text-left">Value</th>
                <th className="border-b px-3 py-1.5 text-left">Path</th>
                <th className="border-b px-3 py-1.5 text-left">Expires</th>
                <th className="border-b px-3 py-1.5" />
              </tr>
            </thead>
            <tbody>
              {current.cookies.map((c, i) => (
                <tr key={i} className="border-b">
                  <td className="px-3 py-1.5 font-mono">{c.name}</td>
                  <td className="px-3 py-1.5 font-mono break-all">{c.value}</td>
                  <td className="px-3 py-1.5 font-mono text-muted-foreground">{c.path ?? '/'}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{c.expires ?? '—'}</td>
                  <td className="px-3 py-1.5 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        const next = current.cookies.filter((_, idx) => idx !== i);
                        await setCookies(current.domain, next);
                        router.refresh();
                      }}
                      className="rounded p-1 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>
    </div>
  );
}
