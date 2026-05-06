import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import Link from 'next/link';
import { FolderOpen, Plus, GitFork } from 'lucide-react';
import { NewCollectionButton } from './new-button';

export default async function CollectionsPage() {
  const { workspace } = await getActiveWorkspace();
  const collections = await db.collection.findMany({
    where: { workspaceId: workspace.id },
    include: {
      _count: { select: { requests: true, folders: true } },
      parentFork: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: 'desc' },
  });

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h1 className="text-sm font-semibold">Collections</h1>
          <p className="text-xs text-muted-foreground">
            All collections in this workspace. Click one to open the runner + request list.
          </p>
        </div>
        <NewCollectionButton />
      </div>
      {collections.length === 0 ? (
        <div className="grid flex-1 place-items-center text-center text-sm text-muted-foreground">
          <div>
            <FolderOpen className="mx-auto mb-2 size-8 opacity-50" />
            <div>No collections yet.</div>
            <div className="mt-1 text-xs">
              Create one above, or save your first request from{' '}
              <Link href="/app/r/new" className="text-primary hover:underline">
                /app/r/new
              </Link>
              .
            </div>
          </div>
        </div>
      ) : (
        <ul className="flex-1 overflow-auto text-sm">
          {collections.map((c) => (
            <li key={c.id}>
              <Link
                href={`/app/c/${c.id}`}
                className="grid grid-cols-[24px_1fr_120px_120px_140px] items-center gap-3 border-b px-4 py-3 hover:bg-muted/40"
              >
                <FolderOpen className="size-4 text-muted-foreground" />
                <div>
                  <div className="font-medium">{c.name}</div>
                  {c.description && (
                    <div className="text-xs text-muted-foreground line-clamp-1">{c.description}</div>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {c._count.requests} requests
                </span>
                <span className="text-xs text-muted-foreground">{c._count.folders} folders</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  {c.parentFork && (
                    <span className="inline-flex items-center gap-1">
                      <GitFork className="size-3" />
                      from {c.parentFork.name}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
