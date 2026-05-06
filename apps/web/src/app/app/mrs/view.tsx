'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GitMerge, X, GitPullRequest } from 'lucide-react';
import { closeMergeRequest, mergeRequest } from '@/app/actions/forks';

interface Mr {
  id: string;
  title: string;
  status: string;
  sourceId: string;
  sourceName: string;
  targetId: string;
  targetName: string;
  openedBy: string;
  diff: { added: string[]; removed: string[] };
  createdAt: string;
}

export function MrsView({ mrs }: { mrs: Mr[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<'OPEN' | 'MERGED' | 'CLOSED' | 'ALL'>('OPEN');
  const filtered = mrs.filter((m) => filter === 'ALL' || m.status === filter);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h1 className="text-sm font-semibold">Merge requests</h1>
          <p className="text-xs text-muted-foreground">
            Propose and apply collection changes. Merging replaces the target's contents.
          </p>
        </div>
        <div className="flex gap-1 text-xs">
          {(['OPEN', 'MERGED', 'CLOSED', 'ALL'] as const).map((f) => (
            <button
              type="button"
              key={f}
              onClick={() => setFilter(f)}
              className={
                'rounded border px-2 py-1 transition ' +
                (filter === f ? 'bg-muted font-medium' : 'text-muted-foreground hover:bg-muted')
              }
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="grid flex-1 place-items-center text-center text-sm text-muted-foreground">
          <div>
            <GitPullRequest className="mx-auto mb-2 size-8 opacity-50" />
            <div>No {filter.toLowerCase()} merge requests.</div>
            <div className="mt-1 text-xs">
              Open one from a collection page → Fork → Open MR back to original.
            </div>
          </div>
        </div>
      ) : (
        <ul className="flex-1 overflow-auto text-xs">
          {filtered.map((m) => (
            <li key={m.id} className="border-b">
              <div className="grid grid-cols-[1fr_120px_120px] items-center gap-3 px-4 py-3">
                <div>
                  <div className="font-medium">{m.title}</div>
                  <div className="mt-0.5 text-muted-foreground">
                    <span>{m.openedBy}</span> wants to merge{' '}
                    <span className="font-mono">{m.sourceName}</span> →{' '}
                    <span className="font-mono">{m.targetName}</span>
                  </div>
                  <div className="mt-1 flex gap-3 text-[11px]">
                    <span className="text-success">+{m.diff.added.length} requests</span>
                    <span className="text-destructive">−{m.diff.removed.length} requests</span>
                  </div>
                </div>
                <span
                  className={
                    'rounded px-2 py-0.5 text-center text-[10px] ' +
                    (m.status === 'OPEN'
                      ? 'bg-success/10 text-success'
                      : m.status === 'MERGED'
                        ? 'bg-primary/10 text-primary'
                        : 'bg-muted text-muted-foreground')
                  }
                >
                  {m.status}
                </span>
                <div className="flex justify-end gap-1">
                  {m.status === 'OPEN' && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          if (window.confirm(`Merge "${m.title}" into ${m.targetName}?`)) {
                            await mergeRequest(m.id);
                            router.refresh();
                          }
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2 text-[11px] font-medium text-primary-foreground transition hover:opacity-90"
                      >
                        <GitMerge className="size-3" />
                        Merge
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await closeMergeRequest(m.id);
                          router.refresh();
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] hover:bg-muted"
                      >
                        <X className="size-3" />
                        Close
                      </button>
                    </>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
