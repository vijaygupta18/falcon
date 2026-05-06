'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { createCollection } from '@/app/actions/collections';

export function NewCollectionButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        const name = window.prompt('Collection name?');
        if (!name) return;
        start(async () => {
          const c = await createCollection(name.trim());
          router.push(`/app/c/${c.id}`);
        });
      }}
      className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
    >
      <Plus className="size-3" /> New collection
    </button>
  );
}
