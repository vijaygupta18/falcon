'use client';

import { useState, useTransition } from 'react';
import { Plus, Trash2, Check, Globe, Edit3 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  activateEnvironment,
  createEnvironment,
  deleteEnvironment,
  renameEnvironment,
  setEnvironmentVars,
  setGlobalVars,
} from '@/app/actions/environments';

interface EnvLite {
  id: string;
  name: string;
  isActive: boolean;
  vars: Record<string, string>;
}

type Row = { key: string; value: string };

const toRows = (vars: Record<string, string>): Row[] =>
  [...Object.entries(vars).map(([key, value]) => ({ key, value })), { key: '', value: '' }];

const toMap = (rows: Row[]): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const r of rows) if (r.key) out[r.key] = r.value;
  return out;
};

export function EnvironmentsView({
  envs,
  globalVars,
}: {
  envs: EnvLite[];
  globalVars: Record<string, string>;
}) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string>(envs[0]?.id ?? '__globals__');
  const [, start] = useTransition();
  const [globalRows, setGlobalRows] = useState<Row[]>(toRows(globalVars));
  const [envRowsMap, setEnvRowsMap] = useState<Record<string, Row[]>>(
    Object.fromEntries(envs.map((e) => [e.id, toRows(e.vars)])),
  );

  const isGlobals = activeId === '__globals__';
  const currentEnv = envs.find((e) => e.id === activeId);
  const rows = isGlobals ? globalRows : envRowsMap[activeId] ?? [];
  const setRows = (next: Row[]) => {
    if (isGlobals) setGlobalRows(next);
    else setEnvRowsMap((m) => ({ ...m, [activeId]: next }));
  };

  const update = (i: number, patch: Partial<Row>) => {
    const next = rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r));
    if (next.at(-1)?.key) next.push({ key: '', value: '' });
    setRows(next);
  };
  const remove = (i: number) => setRows(rows.filter((_, idx) => idx !== i));

  const handleSave = () =>
    start(async () => {
      if (isGlobals) await setGlobalVars(toMap(globalRows));
      else await setEnvironmentVars(activeId, toMap(rows));
      router.refresh();
    });

  const handleNewEnv = () =>
    start(async () => {
      const name = window.prompt('Environment name?', 'Staging');
      if (!name) return;
      const e = await createEnvironment(name.trim());
      setActiveId(e.id);
      setEnvRowsMap((m) => ({ ...m, [e.id]: [{ key: '', value: '' }] }));
      router.refresh();
    });

  const handleActivate = (id: string | null) =>
    start(async () => {
      await activateEnvironment(id);
      router.refresh();
    });

  return (
    <div className="grid h-full grid-cols-[260px_1fr]">
      <aside className="overflow-auto border-r p-1">
        <div className="flex items-center justify-between px-2 py-2 text-xs font-medium text-muted-foreground">
          <span>Environments</span>
          <button
            type="button"
            onClick={handleNewEnv}
            className="rounded p-0.5 hover:bg-muted hover:text-foreground"
            aria-label="New environment"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => setActiveId('__globals__')}
          className={
            'flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm transition hover:bg-muted ' +
            (isGlobals ? 'bg-muted font-medium' : 'text-muted-foreground')
          }
        >
          <Globe className="size-3.5" />
          Globals
          <span className="ml-auto text-xs text-muted-foreground">{Object.keys(globalVars).length}</span>
        </button>
        <div className="my-1 h-px bg-border" />
        {envs.length === 0 && (
          <div className="px-2 py-3 text-xs text-muted-foreground">No environments yet.</div>
        )}
        {envs.map((e) => (
          <div key={e.id} className="group flex items-center">
            <button
              type="button"
              onClick={() => setActiveId(e.id)}
              className={
                'flex flex-1 items-center gap-2 rounded px-2 py-1.5 text-sm transition hover:bg-muted ' +
                (activeId === e.id ? 'bg-muted font-medium' : 'text-muted-foreground')
              }
            >
              <span className="flex-1 truncate text-left">{e.name}</span>
              {e.isActive && (
                <span className="rounded bg-success/10 px-1 py-0.5 text-[10px] text-success">
                  active
                </span>
              )}
            </button>
            <div className="opacity-0 group-hover:opacity-100">
              <button
                type="button"
                title={e.isActive ? 'Deactivate' : 'Activate'}
                onClick={() => handleActivate(e.isActive ? null : e.id)}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Check className={'size-3 ' + (e.isActive ? 'text-success' : '')} />
              </button>
              <button
                type="button"
                onClick={async () => {
                  const name = window.prompt('Rename environment', e.name);
                  if (name && name !== e.name) {
                    await renameEnvironment(e.id, name);
                    router.refresh();
                  }
                }}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Edit3 className="size-3" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm(`Delete environment "${e.name}"?`)) {
                    await deleteEnvironment(e.id);
                    if (activeId === e.id) setActiveId('__globals__');
                    router.refresh();
                  }
                }}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          </div>
        ))}
      </aside>

      <main className="flex h-full flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <h1 className="text-sm font-semibold">
              {isGlobals ? 'Globals' : currentEnv?.name}
            </h1>
            <p className="text-xs text-muted-foreground">
              {isGlobals
                ? 'Variables shared across all environments and collections.'
                : 'Per-environment variables. Reference with {{var}}.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90"
          >
            Save
          </button>
        </div>

        <div className="flex-1 overflow-auto">
          <div className="grid grid-cols-[1fr_2fr_28px] border-b text-xs text-muted-foreground">
            <div className="px-3 py-2">Variable</div>
            <div className="px-3 py-2">Value</div>
            <div />
          </div>
          {rows.map((r, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: row index is identity here
              key={i}
              className="grid grid-cols-[1fr_2fr_28px] border-b text-xs"
            >
              <input
                value={r.key}
                onChange={(e) => update(i, { key: e.target.value })}
                placeholder="KEY"
                className="bg-transparent px-3 py-2 font-mono outline-none placeholder:text-muted-foreground/50"
              />
              <input
                value={r.value}
                onChange={(e) => update(i, { value: e.target.value })}
                placeholder="value"
                className="bg-transparent px-3 py-2 outline-none placeholder:text-muted-foreground/50"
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
      </main>
    </div>
  );
}
