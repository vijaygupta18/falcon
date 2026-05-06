'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { GitFork, GitPullRequest, Loader2 } from 'lucide-react';
import { forkCollection, openMergeRequest } from '@/app/actions/forks';

export function CollectionActions({
  collection,
}: {
  collection: { id: string; name: string; parentForkId: string | null };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [showMr, setShowMr] = useState(false);
  const [mrTitle, setMrTitle] = useState('');

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() =>
          start(async () => {
            const fork = await forkCollection(collection.id);
            router.push(`/app/c/${fork.id}`);
          })
        }
        disabled={pending}
        className="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-xs transition hover:bg-muted disabled:opacity-50"
      >
        {pending ? <Loader2 className="size-3 animate-spin" /> : <GitFork className="size-3" />}
        Fork
      </button>
      {collection.parentForkId && !showMr && (
        <button
          type="button"
          onClick={() => {
            setShowMr(true);
            setMrTitle(`Update from ${collection.name}`);
          }}
          className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
        >
          <GitPullRequest className="size-3" />
          Open MR
        </button>
      )}
      {showMr && collection.parentForkId && (
        <div className="flex items-center gap-1">
          <input
            value={mrTitle}
            onChange={(e) => setMrTitle(e.target.value)}
            placeholder="MR title"
            className="h-8 w-56 rounded border bg-muted/30 px-2 text-xs outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={() =>
              start(async () => {
                if (!mrTitle.trim() || !collection.parentForkId) return;
                await openMergeRequest({
                  sourceCollectionId: collection.id,
                  targetCollectionId: collection.parentForkId,
                  title: mrTitle.trim(),
                });
                setShowMr(false);
                router.push('/app/mrs');
              })
            }
            disabled={pending}
            className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            Open
          </button>
          <button
            type="button"
            onClick={() => setShowMr(false)}
            className="h-8 rounded-md px-2 text-xs hover:bg-muted"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
