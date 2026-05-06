'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Play, Pause, Square, Plus } from 'lucide-react';
import { startCapture, stopCapture, pauseCapture } from '@/app/actions/capture';

interface Session {
  id: string;
  mode: string;
  status: string;
  captured: number;
  startedAt: string;
  stoppedAt: string | null;
}

export function CaptureView({ sessions }: { sessions: Session[] }) {
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h1 className="text-sm font-semibold">Capture</h1>
          <p className="text-xs text-muted-foreground">
            Capture browser traffic via the Chrome extension, or HTTP traffic via the proxy.
          </p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() =>
              start(async () => {
                await startCapture('INTERCEPTOR');
                router.refresh();
              })
            }
            className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-3" />
            New extension session
          </button>
          <button
            type="button"
            onClick={() =>
              start(async () => {
                await startCapture('PROXY');
                router.refresh();
              })
            }
            className="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-xs hover:bg-muted"
          >
            <Plus className="size-3" />
            New proxy session
          </button>
        </div>
      </div>
      {sessions.length === 0 ? (
        <div className="grid flex-1 place-items-center text-center text-sm text-muted-foreground">
          <div>
            No capture sessions yet.
            <div className="mt-1 text-xs">
              Install the Chrome extension from <code className="rounded bg-muted px-1">apps/extension</code> (load unpacked).
            </div>
          </div>
        </div>
      ) : (
        <ul className="flex-1 overflow-auto text-xs">
          {sessions.map((s) => (
            <li key={s.id} className="grid grid-cols-[80px_80px_80px_120px_120px_1fr] items-center gap-3 border-b px-4 py-2.5">
              <span className="rounded bg-muted px-2 py-0.5 text-[10px]">{s.mode}</span>
              <span
                className={
                  'rounded px-2 py-0.5 text-[10px] ' +
                  (s.status === 'ACTIVE'
                    ? 'bg-success/10 text-success'
                    : s.status === 'PAUSED'
                      ? 'bg-yellow-500/10 text-yellow-500'
                      : 'bg-muted text-muted-foreground')
                }
              >
                {s.status}
              </span>
              <span>{s.captured} reqs</span>
              <span className="text-muted-foreground">
                {new Date(s.startedAt).toLocaleString()}
              </span>
              <span className="text-muted-foreground">
                {s.stoppedAt ? new Date(s.stoppedAt).toLocaleString() : '—'}
              </span>
              <div className="flex justify-end gap-1">
                {s.status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() =>
                      start(async () => {
                        await pauseCapture(s.id);
                        router.refresh();
                      })
                    }
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    title="Pause"
                  >
                    <Pause className="size-3.5" />
                  </button>
                )}
                {s.status === 'PAUSED' && (
                  <button
                    type="button"
                    onClick={() =>
                      start(async () => {
                        await pauseCapture(s.id, 'resume');
                        router.refresh();
                      })
                    }
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    title="Resume"
                  >
                    <Play className="size-3.5" />
                  </button>
                )}
                {s.status !== 'STOPPED' && (
                  <button
                    type="button"
                    onClick={() =>
                      start(async () => {
                        await stopCapture(s.id);
                        router.refresh();
                      })
                    }
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                    title="Stop"
                  >
                    <Square className="size-3.5" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
