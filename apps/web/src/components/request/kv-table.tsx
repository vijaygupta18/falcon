'use client';

import { Trash2 } from 'lucide-react';
import type { KV } from './types';

export function KVTable({
  rows,
  onChange,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
}: {
  rows: KV[];
  onChange: (rows: KV[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
}) {
  const update = (i: number, patch: Partial<KV>) => {
    const next = rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r));
    // Ensure trailing empty row exists.
    const last = next[next.length - 1];
    if (!last || (last.key && last.value !== undefined)) {
      next.push({ key: '', value: '', enabled: true });
    }
    onChange(next);
  };
  const remove = (i: number) => {
    const next = rows.filter((_, idx) => idx !== i);
    if (next.length === 0) next.push({ key: '', value: '', enabled: true });
    onChange(next);
  };

  return (
    <div className="text-xs">
      <div className="grid grid-cols-[28px_1fr_1fr_28px] border-b text-muted-foreground">
        <div />
        <div className="px-2 py-1.5">{keyPlaceholder}</div>
        <div className="px-2 py-1.5">{valuePlaceholder}</div>
        <div />
      </div>
      {rows.map((r, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: stable index, mutable rows
          key={i}
          className="grid grid-cols-[28px_1fr_1fr_28px] border-b transition hover:bg-muted/30"
        >
          <label className="grid place-items-center">
            <input
              type="checkbox"
              checked={r.enabled}
              onChange={(e) => update(i, { enabled: e.target.checked })}
              className="size-3 accent-primary"
            />
          </label>
          <input
            value={r.key}
            placeholder={keyPlaceholder}
            onChange={(e) => update(i, { key: e.target.value })}
            className="bg-transparent px-2 py-1.5 outline-none placeholder:text-muted-foreground/50"
          />
          <input
            value={r.value}
            placeholder={valuePlaceholder}
            onChange={(e) => update(i, { value: e.target.value })}
            className="bg-transparent px-2 py-1.5 outline-none placeholder:text-muted-foreground/50"
          />
          <button
            type="button"
            onClick={() => remove(i)}
            className="grid place-items-center text-muted-foreground transition hover:text-destructive"
            aria-label="Remove"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
