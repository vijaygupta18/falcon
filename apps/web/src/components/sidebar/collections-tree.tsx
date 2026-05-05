'use client';

import { useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronRight, ChevronDown, FolderClosed, FolderOpen, FilePlus, MoreHorizontal, Plus, Trash2, Edit3 } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/cn';
import {
  createCollection,
  createFolder,
  deleteCollection,
  deleteFolder,
  deleteRequest,
  renameCollection,
  renameFolder,
  renameRequest,
} from '@/app/actions/collections';

export interface CollectionNode {
  id: string;
  name: string;
  folders: { id: string; name: string; parentFolderId: string | null; order: number }[];
  requests: {
    id: string;
    name: string;
    method: string;
    folderId: string | null;
    order: number;
  }[];
}

const METHOD_COLOR: Record<string, string> = {
  GET: 'text-success',
  POST: 'text-yellow-500',
  PUT: 'text-blue-500',
  PATCH: 'text-cyan-500',
  DELETE: 'text-destructive',
};

export function CollectionsTree({ collections }: { collections: CollectionNode[] }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [showNew, setShowNew] = useState(false);
  const [, start] = useTransition();
  const router = useRouter();

  const toggle = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));

  return (
    <div className="px-1">
      <div className="mb-1 flex items-center justify-between px-2 py-1.5 text-xs font-medium text-muted-foreground">
        <span>Collections</span>
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="rounded p-0.5 hover:bg-muted hover:text-foreground"
          aria-label="New collection"
        >
          <Plus className="size-3.5" />
        </button>
      </div>

      {collections.length === 0 && (
        <div className="px-2 py-3 text-xs text-muted-foreground">
          No collections yet. <button className="underline" onClick={() => setShowNew(true)}>Create one</button>.
        </div>
      )}

      {collections.map((c) => {
        const isOpen = open[c.id] ?? true;
        const rootFolders = c.folders.filter((f) => !f.parentFolderId);
        const rootRequests = c.requests.filter((r) => !r.folderId);
        return (
          <div key={c.id} className="mb-0.5 text-sm">
            <Row
              indent={0}
              icon={isOpen ? <FolderOpen className="size-3.5" /> : <FolderClosed className="size-3.5" />}
              chevron={
                <button
                  type="button"
                  onClick={() => toggle(c.id)}
                  className="grid size-4 place-items-center"
                >
                  {isOpen ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                </button>
              }
              label={
                <Link href={`/app/c/${c.id}`} className="block flex-1 truncate font-medium">
                  {c.name}
                </Link>
              }
              menu={
                <NodeMenu
                  onAddRequest={() =>
                    start(() => {
                      router.push(`/app/r/new?collectionId=${c.id}`);
                    })
                  }
                  onAddFolder={async () => {
                    const name = window.prompt('Folder name?');
                    if (name) await createFolder(c.id, name);
                  }}
                  onRename={async () => {
                    const name = window.prompt('New name?', c.name);
                    if (name && name !== c.name) await renameCollection(c.id, name);
                  }}
                  onDelete={async () => {
                    if (window.confirm(`Delete collection "${c.name}" and all its contents?`)) {
                      await deleteCollection(c.id);
                    }
                  }}
                />
              }
            />
            {isOpen && (
              <div>
                {rootFolders.map((f) => (
                  <FolderRow
                    key={f.id}
                    indent={1}
                    folder={f}
                    collection={c}
                    open={open}
                    toggle={toggle}
                  />
                ))}
                {rootRequests.map((r) => (
                  <RequestRow key={r.id} indent={1} request={r} />
                ))}
                {!rootFolders.length && !rootRequests.length && (
                  <div className="ml-6 py-1 text-xs text-muted-foreground/70">empty</div>
                )}
              </div>
            )}
          </div>
        );
      })}

      <NewCollectionDialog open={showNew} onOpenChange={setShowNew} />
    </div>
  );
}

function FolderRow({
  folder,
  collection,
  indent,
  open,
  toggle,
}: {
  folder: CollectionNode['folders'][number];
  collection: CollectionNode;
  indent: number;
  open: Record<string, boolean>;
  toggle: (id: string) => void;
}) {
  const isOpen = open[folder.id] ?? false;
  const childFolders = collection.folders.filter((f) => f.parentFolderId === folder.id);
  const childRequests = collection.requests.filter((r) => r.folderId === folder.id);
  const router = useRouter();

  return (
    <>
      <Row
        indent={indent}
        chevron={
          <button
            type="button"
            onClick={() => toggle(folder.id)}
            className="grid size-4 place-items-center"
          >
            {isOpen ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
          </button>
        }
        icon={
          isOpen ? <FolderOpen className="size-3.5" /> : <FolderClosed className="size-3.5" />
        }
        label={folder.name}
        menu={
          <NodeMenu
            onAddRequest={() =>
              router.push(`/app/r/new?collectionId=${collection.id}&folderId=${folder.id}`)
            }
            onAddFolder={async () => {
              const name = window.prompt('Folder name?');
              if (name) await createFolder(collection.id, name, folder.id);
            }}
            onRename={async () => {
              const name = window.prompt('New name?', folder.name);
              if (name && name !== folder.name) await renameFolder(folder.id, name);
            }}
            onDelete={async () => {
              if (window.confirm(`Delete folder "${folder.name}"?`)) await deleteFolder(folder.id);
            }}
          />
        }
      />
      {isOpen && (
        <>
          {childFolders.map((f) => (
            <FolderRow
              key={f.id}
              indent={indent + 1}
              folder={f}
              collection={collection}
              open={open}
              toggle={toggle}
            />
          ))}
          {childRequests.map((r) => (
            <RequestRow key={r.id} indent={indent + 1} request={r} />
          ))}
        </>
      )}
    </>
  );
}

function RequestRow({
  request,
  indent,
}: {
  request: { id: string; name: string; method: string };
  indent: number;
}) {
  const path = usePathname();
  const active = path?.includes(`/r/${request.id}`);
  return (
    <Row
      indent={indent}
      icon={<span className={cn('font-mono text-[10px] font-bold', METHOD_COLOR[request.method])}>{request.method.slice(0, 4)}</span>}
      label={
        <Link href={`/app/r/${request.id}`} className="block flex-1 truncate">
          {request.name}
        </Link>
      }
      active={!!active}
      menu={
        <NodeMenu
          onRename={async () => {
            const name = window.prompt('New name?', request.name);
            if (name && name !== request.name) await renameRequest(request.id, name);
          }}
          onDelete={async () => {
            if (window.confirm(`Delete "${request.name}"?`)) await deleteRequest(request.id);
          }}
        />
      }
    />
  );
}

function Row({
  indent,
  chevron,
  icon,
  label,
  menu,
  active,
}: {
  indent: number;
  chevron?: ReactNode;
  icon?: ReactNode;
  label: ReactNode;
  menu?: ReactNode;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        'group flex h-7 items-center gap-1 rounded-md pr-1 text-sm transition hover:bg-muted',
        active && 'bg-muted/70 text-foreground',
      )}
      style={{ paddingLeft: 4 + indent * 12 }}
    >
      <div className="grid size-4 place-items-center">{chevron}</div>
      <div className="grid size-5 place-items-center text-muted-foreground">{icon}</div>
      <div className="min-w-0 flex-1 truncate">{label}</div>
      <div className="opacity-0 transition group-hover:opacity-100">{menu}</div>
    </div>
  );
}

function NodeMenu({
  onAddRequest,
  onAddFolder,
  onRename,
  onDelete,
}: {
  onAddRequest?: () => void;
  onAddFolder?: () => void;
  onRename?: () => void;
  onDelete?: () => void;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
          aria-label="More"
        >
          <MoreHorizontal className="size-3.5" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="w-44 rounded-md border bg-card p-1 text-xs shadow-md"
        >
          {onAddRequest && (
            <Item onSelect={onAddRequest} icon={<FilePlus className="size-3.5" />} label="New request" />
          )}
          {onAddFolder && (
            <Item onSelect={onAddFolder} icon={<Plus className="size-3.5" />} label="New folder" />
          )}
          {onRename && (
            <Item onSelect={onRename} icon={<Edit3 className="size-3.5" />} label="Rename" />
          )}
          {onDelete && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-border" />
              <Item
                onSelect={onDelete}
                icon={<Trash2 className="size-3.5" />}
                label="Delete"
                danger
              />
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function Item({
  onSelect,
  icon,
  label,
  danger,
}: {
  onSelect: () => void;
  icon: ReactNode;
  label: string;
  danger?: boolean;
}) {
  return (
    <DropdownMenu.Item
      onSelect={onSelect}
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 transition hover:bg-muted data-[highlighted]:bg-muted',
        danger && 'text-destructive',
      )}
    >
      {icon}
      <span>{label}</span>
    </DropdownMenu.Item>
  );
}

function NewCollectionDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [pending, start] = useTransition();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-[20vh] z-50 w-full max-w-sm -translate-x-1/2 rounded-xl border bg-card p-6 shadow-2xl">
          <Dialog.Title className="text-lg font-semibold">New collection</Dialog.Title>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              start(async () => {
                await createCollection(name.trim());
                setName('');
                onOpenChange(false);
              });
            }}
            className="mt-4"
          >
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My API"
              className="h-9 w-full rounded-md border bg-muted/30 px-3 text-sm outline-none focus:border-primary"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="h-9 rounded-md px-4 text-sm transition hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pending || !name.trim()}
                className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
