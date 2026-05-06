'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Pause, Play, Trash2, Activity } from 'lucide-react';
import { createMonitor, deleteMonitor, setMonitorStatus } from '@/app/actions/monitors';

interface MonitorRow {
  id: string;
  cron: string;
  status: string;
  collectionId: string;
  collectionName: string;
  environmentName?: string;
  alerts: { email?: string };
  lastRunAt: string | null;
  lastStatus: string | null;
}

const PRESETS = [
  { label: 'Every minute', cron: '* * * * *' },
  { label: 'Every 5 minutes', cron: '*/5 * * * *' },
  { label: 'Every hour', cron: '0 * * * *' },
  { label: 'Daily 9am UTC', cron: '0 9 * * *' },
];

export function MonitorsView({
  monitors,
  collections,
  envs,
}: {
  monitors: MonitorRow[];
  collections: { id: string; name: string; requestCount: number }[];
  envs: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [collectionId, setCollectionId] = useState(collections[0]?.id ?? '');
  const [environmentId, setEnvironmentId] = useState('');
  const [cron, setCron] = useState('*/5 * * * *');
  const [alertEmail, setAlertEmail] = useState('');
  const [, start] = useTransition();

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h1 className="text-sm font-semibold">Monitors</h1>
          <p className="text-xs text-muted-foreground">
            Cron-scheduled collection runs. Worker tier picks them up; results go to history & Activity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          disabled={collections.length === 0}
          className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          <Plus className="size-3" />
          New monitor
        </button>
      </div>

      {creating && (
        <div className="border-b bg-muted/20 px-4 py-3">
          <div className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] items-end gap-2 text-xs">
            <label>
              <span className="mb-1 block text-[10px] uppercase tracking-wide text-muted-foreground">Collection</span>
              <select
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="h-8 w-full rounded border bg-background px-2"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.requestCount})</option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-1 block text-[10px] uppercase tracking-wide text-muted-foreground">Environment</span>
              <select
                value={environmentId}
                onChange={(e) => setEnvironmentId(e.target.value)}
                className="h-8 w-full rounded border bg-background px-2"
              >
                <option value="">None</option>
                {envs.map((e) => (
                  <option key={e.id} value={e.id}>{e.name}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-1 block text-[10px] uppercase tracking-wide text-muted-foreground">Cron</span>
              <input
                value={cron}
                onChange={(e) => setCron(e.target.value)}
                className="h-8 w-full rounded border bg-background px-2 font-mono"
              />
              <div className="mt-1 flex gap-1">
                {PRESETS.map((p) => (
                  <button
                    key={p.cron}
                    type="button"
                    onClick={() => setCron(p.cron)}
                    className="rounded border px-1 py-0.5 text-[9px] hover:bg-muted"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </label>
            <label>
              <span className="mb-1 block text-[10px] uppercase tracking-wide text-muted-foreground">Alert email</span>
              <input
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
                placeholder="oncall@…"
                className="h-8 w-full rounded border bg-background px-2"
              />
            </label>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() =>
                  start(async () => {
                    await createMonitor({ collectionId, environmentId: environmentId || undefined, cron, alertEmail: alertEmail || undefined });
                    setCreating(false);
                    router.refresh();
                  })
                }
                className="h-8 rounded-md bg-primary px-3 text-xs text-primary-foreground"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="h-8 rounded-md px-3 text-xs hover:bg-muted"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {monitors.length === 0 ? (
        <div className="grid flex-1 place-items-center text-center text-sm text-muted-foreground">
          <div>
            <Activity className="mx-auto mb-2 size-8 opacity-50" />
            <div>No monitors yet.</div>
            <div className="mt-1 text-xs">Create one above to schedule recurring collection runs.</div>
          </div>
        </div>
      ) : (
        <ul className="flex-1 overflow-auto text-xs">
          {monitors.map((m) => (
            <li key={m.id} className="grid grid-cols-[1fr_140px_120px_100px_120px_auto] items-center gap-3 border-b px-4 py-2.5">
              <div>
                <div className="font-medium">{m.collectionName}</div>
                <div className="font-mono text-[10px] text-muted-foreground">{m.cron}</div>
              </div>
              <span className="text-muted-foreground">{m.environmentName ?? '—'}</span>
              <span
                className={
                  'rounded px-2 py-0.5 text-center text-[10px] ' +
                  (m.status === 'ACTIVE' ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground')
                }
              >
                {m.status}
              </span>
              <span className="text-muted-foreground">
                {m.lastRunAt ? new Date(m.lastRunAt).toLocaleString() : '—'}
              </span>
              <span
                className={
                  m.lastStatus === 'PASSED'
                    ? 'text-success'
                    : m.lastStatus === 'FAILED'
                      ? 'text-destructive'
                      : 'text-muted-foreground'
                }
              >
                {m.lastStatus ?? '—'}
              </span>
              <div className="flex justify-end gap-1">
                <button
                  type="button"
                  onClick={() =>
                    start(async () => {
                      await setMonitorStatus(m.id, m.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE');
                      router.refresh();
                    })
                  }
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  title={m.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                >
                  {m.status === 'ACTIVE' ? <Pause className="size-3" /> : <Play className="size-3" />}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (window.confirm(`Delete monitor for ${m.collectionName}?`)) {
                      await deleteMonitor(m.id);
                      router.refresh();
                    }
                  }}
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
