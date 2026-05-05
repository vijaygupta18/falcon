'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useState, useTransition } from 'react';
import { createCollection } from '@/app/actions/collections';

export function SaveDialog({
  open,
  onOpenChange,
  collections,
  defaultName,
  onSave,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  collections: Array<{ id: string; name: string }>;
  defaultName: string;
  onSave: (target: { collectionId: string; name: string }) => void;
}) {
  const [name, setName] = useState(defaultName);
  const [collectionId, setCollectionId] = useState(collections[0]?.id ?? '');
  const [creating, setCreating] = useState(false);
  const [newCollName, setNewCollName] = useState('');
  const [, start] = useTransition();

  const handleCreate = () =>
    start(async () => {
      const c = await createCollection(newCollName.trim());
      setCollectionId(c.id);
      setCreating(false);
      setNewCollName('');
    });

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-[20vh] z-50 w-full max-w-md -translate-x-1/2 rounded-xl border bg-card p-6 shadow-2xl">
          <Dialog.Title className="text-lg font-semibold">Save request</Dialog.Title>
          <div className="mt-4 space-y-3">
            <label className="block text-xs">
              <span className="mb-1 block uppercase tracking-wide text-muted-foreground">Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-9 w-full rounded-md border bg-muted/30 px-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="block text-xs">
              <span className="mb-1 block uppercase tracking-wide text-muted-foreground">
                Collection
              </span>
              {creating ? (
                <div className="flex gap-2">
                  <input
                    value={newCollName}
                    onChange={(e) => setNewCollName(e.target.value)}
                    placeholder="New collection name"
                    className="h-9 flex-1 rounded-md border bg-muted/30 px-3 text-sm outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={handleCreate}
                    disabled={!newCollName.trim()}
                    className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
                  >
                    Create
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreating(false)}
                    className="h-9 rounded-md px-3 text-sm hover:bg-muted"
                  >
                    Cancel
                  </button>
                </div>
              ) : collections.length === 0 ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setCreating(true)}
                    className="rounded border border-dashed px-3 py-1.5 text-sm hover:bg-muted"
                  >
                    + Create your first collection
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <select
                    value={collectionId}
                    onChange={(e) => setCollectionId(e.target.value)}
                    className="h-9 flex-1 rounded-md border bg-muted/30 px-2 text-sm outline-none focus:border-primary"
                  >
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setCreating(true)}
                    className="h-9 rounded-md border px-3 text-xs hover:bg-muted"
                  >
                    + New
                  </button>
                </div>
              )}
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-md px-4 text-sm hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!collectionId || !name.trim()}
              onClick={() => onSave({ collectionId, name: name.trim() })}
              className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
