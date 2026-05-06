import { notFound } from 'next/navigation';
import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { CollectionRunner } from './runner';
import { CollectionActions } from './actions';
import Link from 'next/link';

export default async function CollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { workspace } = await getActiveWorkspace();
  const collection = await db.collection.findFirst({
    where: { id, workspaceId: workspace.id },
    include: {
      folders: { orderBy: { order: 'asc' } },
      requests: { orderBy: { order: 'asc' } },
    },
  });
  if (!collection) notFound();

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-start justify-between border-b px-4 py-3">
        <div>
          <h1 className="text-sm font-semibold">{collection.name}</h1>
          {collection.description && (
            <p className="mt-1 text-xs text-muted-foreground">{collection.description}</p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            {collection.requests.length} requests · {collection.folders.length} folders
            {collection.parentForkId && (
              <>
                {' '}
                ·{' '}
                <Link
                  href={`/app/c/${collection.parentForkId}`}
                  className="text-primary hover:underline"
                >
                  forked from upstream
                </Link>
              </>
            )}
          </p>
        </div>
        <CollectionActions
          collection={{ id: collection.id, name: collection.name, parentForkId: collection.parentForkId }}
        />
      </div>
      <div className="grid flex-1 grid-cols-2 overflow-hidden">
        <div className="overflow-auto border-r p-4">
          <h2 className="mb-2 text-[10px] uppercase tracking-wide text-muted-foreground">
            Requests
          </h2>
          <ul className="space-y-1 text-xs">
            {collection.requests.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/app/r/${r.id}`}
                  className="flex items-center gap-2 rounded px-2 py-1.5 transition hover:bg-muted"
                >
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[9px] font-bold">
                    {r.method}
                  </span>
                  <span className="truncate">{r.name}</span>
                  <span className="ml-auto truncate font-mono text-[10px] text-muted-foreground">
                    {r.url}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <CollectionRunner
          collectionId={collection.id}
          requests={collection.requests.map((r) => ({ id: r.id, name: r.name, method: r.method }))}
        />
      </div>
    </div>
  );
}
