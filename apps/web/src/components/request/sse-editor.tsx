'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Plug, X } from 'lucide-react';

interface Event {
  type: string;
  data: string;
  ts: number;
}

export function SseEditor() {
  const [url, setUrl] = useState('https://stream.wikimedia.org/v2/stream/recentchange');
  const [status, setStatus] = useState<'idle' | 'streaming' | 'closed'>('idle');
  const [events, setEvents] = useState<Event[]>([]);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const tail = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => ctrl.current?.abort(), []);
  useEffect(() => tail.current?.scrollIntoView({ block: 'end' }), [events]);

  const start = async () => {
    setError(null);
    setEvents([]);
    setStatus('streaming');
    const controller = new AbortController();
    ctrl.current = controller;
    try {
      const res = await fetch('http://localhost:3001/sse-stream', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ method: 'GET', url, headers: [], body: { kind: 'NONE' } }),
      });
      if (!res.body) throw new Error('no stream');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';
        for (const block of blocks) {
          const ev: Event = { type: 'message', data: '', ts: Date.now() };
          for (const line of block.split('\n')) {
            if (line.startsWith('event: ')) ev.type = line.slice(7);
            else if (line.startsWith('data: ')) ev.data += (ev.data ? '\n' : '') + line.slice(6);
          }
          if (ev.data) setEvents((prev) => [...prev.slice(-499), ev]);
        }
      }
      setStatus('closed');
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message);
      setStatus('closed');
    }
  };

  const stop = () => ctrl.current?.abort();

  return (
    <div className="grid h-full grid-rows-[auto_1fr]">
      <div className="border-b px-3 pt-2.5 pb-3">
        <div className="flex items-center gap-2">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/events"
            disabled={status === 'streaming'}
            className="h-9 flex-1 rounded-md border bg-muted/30 px-3 font-mono text-sm outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={status === 'streaming' ? stop : start}
            className={
              'inline-flex h-9 items-center gap-2 rounded-md px-4 text-sm font-medium ' +
              (status === 'streaming' ? 'bg-destructive text-white' : 'bg-primary text-primary-foreground')
            }
          >
            {status === 'streaming' ? <X className="size-3.5" /> : <Plug className="size-3.5" />}
            {status === 'streaming' ? 'Stop' : 'Connect'}
          </button>
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          {status === 'streaming' && (
            <span className="inline-flex items-center gap-1">
              <Loader2 className="size-3 animate-spin" /> streaming…
            </span>
          )}
          {status === 'closed' && <span>closed</span>}
          {error && <span className="text-destructive">· {error}</span>}
          {' · '}
          <span>{events.length} events</span>
        </div>
      </div>

      <div className="overflow-auto p-2 font-mono text-[11px]">
        {events.length === 0 && (
          <div className="grid h-full place-items-center text-muted-foreground">
            Connect to an SSE endpoint to see events stream in.
          </div>
        )}
        {events.map((e, i) => (
          <div key={i} className="mb-1 rounded border-l-2 border-success bg-success/5 p-2">
            <div className="text-[10px] text-muted-foreground">
              {e.type} · {new Date(e.ts).toLocaleTimeString()}
            </div>
            <pre className="mt-1 whitespace-pre-wrap break-all">{e.data.slice(0, 500)}</pre>
          </div>
        ))}
        <div ref={tail} />
      </div>
    </div>
  );
}
