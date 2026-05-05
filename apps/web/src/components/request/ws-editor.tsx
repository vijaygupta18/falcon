'use client';

import { useEffect, useRef, useState } from 'react';
import { Plug, Send, X, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { KVTable } from './kv-table';
import type { KV } from './types';

interface WsMessage {
  direction: 'in' | 'out';
  payload: string;
  ts: number;
}

const WS_BRIDGE = 'ws://localhost:3001/ws-bridge';

export function WsEditor() {
  const [url, setUrl] = useState('wss://ws.postman-echo.com/raw');
  const [headers, setHeaders] = useState<KV[]>([{ key: '', value: '', enabled: true }]);
  const [protocols, setProtocols] = useState('');
  const [outgoing, setOutgoing] = useState('');
  const [messages, setMessages] = useState<WsMessage[]>([]);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'open' | 'closed'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'compose' | 'headers'>('compose');
  const wsRef = useRef<WebSocket | null>(null);
  const tailRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => wsRef.current?.close(), []);
  useEffect(() => {
    tailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const connect = () => {
    setError(null);
    if (status === 'open' || status === 'connecting') return;
    setStatus('connecting');
    setMessages([]);
    const w = new WebSocket(WS_BRIDGE);
    wsRef.current = w;
    w.addEventListener('open', () => {
      const h: Record<string, string> = {};
      for (const kv of headers) if (kv.enabled !== false && kv.key) h[kv.key] = kv.value;
      w.send(
        JSON.stringify({
          type: 'connect',
          url,
          headers: h,
          protocols: protocols ? protocols.split(',').map((s) => s.trim()).filter(Boolean) : [],
        }),
      );
    });
    w.addEventListener('message', (e) => {
      let m: any;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === 'open') setStatus('open');
      else if (m.type === 'message') {
        setMessages((prev) => [...prev, { direction: m.direction, payload: m.payload, ts: m.ts }]);
      } else if (m.type === 'error') {
        setError(m.message);
      } else if (m.type === 'close') {
        setStatus('closed');
      }
    });
    w.addEventListener('close', () => setStatus('closed'));
    w.addEventListener('error', () => setError('Bridge connection failed'));
  };

  const disconnect = () => {
    wsRef.current?.send(JSON.stringify({ type: 'close' }));
    wsRef.current?.close();
    setStatus('closed');
  };

  const send = () => {
    if (!outgoing) return;
    wsRef.current?.send(JSON.stringify({ type: 'send', payload: outgoing }));
    setOutgoing('');
  };

  return (
    <div className="grid h-full grid-rows-[auto_1fr]">
      <div className="border-b px-3 pt-2.5 pb-3">
        <div className="flex items-center gap-2">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="wss://example.com/socket"
            disabled={status === 'open' || status === 'connecting'}
            className="h-9 flex-1 rounded-md border bg-muted/30 px-3 font-mono text-sm outline-none focus:border-primary disabled:opacity-50"
          />
          <button
            type="button"
            onClick={status === 'open' ? disconnect : connect}
            disabled={status === 'connecting'}
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-md px-4 text-sm font-medium transition',
              status === 'open'
                ? 'bg-destructive text-white hover:opacity-90'
                : 'bg-primary text-primary-foreground hover:opacity-90',
              'disabled:opacity-50',
            )}
          >
            {status === 'open' ? <X className="size-3.5" /> : <Plug className="size-3.5" />}
            {status === 'open' ? 'Disconnect' : status === 'connecting' ? 'Connecting…' : 'Connect'}
          </button>
        </div>
        <div className="mt-1 flex items-center gap-2 text-[11px]">
          <StatusDot status={status} />
          <span className="text-muted-foreground">{status}</span>
          {error && <span className="text-destructive">· {error}</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 overflow-hidden">
        <div className="flex flex-col overflow-hidden border-r">
          <div className="flex items-center gap-1 border-b px-2">
            {(['compose', 'headers'] as const).map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  'border-b-2 px-3 py-2 text-xs transition',
                  tab === t
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {t === 'compose' ? 'Compose' : 'Headers'}
              </button>
            ))}
          </div>
          {tab === 'compose' ? (
            <div className="flex flex-1 flex-col">
              <textarea
                value={outgoing}
                onChange={(e) => setOutgoing(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') send();
                }}
                placeholder='Type a message and press ⌘+Enter to send…\n\n{ "type": "ping" }'
                spellCheck={false}
                className="size-full resize-none bg-transparent p-3 font-mono text-xs outline-none placeholder:text-muted-foreground/50"
              />
              <div className="flex items-center justify-between border-t px-3 py-2">
                <div className="text-[10px] text-muted-foreground">⌘+Enter to send</div>
                <button
                  type="button"
                  onClick={send}
                  disabled={status !== 'open' || !outgoing}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  <Send className="size-3" /> Send
                </button>
              </div>
            </div>
          ) : (
            <KVTable rows={headers} onChange={setHeaders} keyPlaceholder="Header" />
          )}
        </div>

        <div className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b px-3 py-2 text-[11px]">
            <span className="text-muted-foreground">{messages.length} messages</span>
            <button
              type="button"
              onClick={() => setMessages([])}
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <Trash2 className="size-3" /> Clear
            </button>
          </div>
          <div className="flex-1 overflow-auto p-2">
            {messages.length === 0 && (
              <div className="grid h-full place-items-center text-xs text-muted-foreground">
                Send or receive a message to see the stream.
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={cn(
                  'mb-1 rounded p-2 font-mono text-[11px]',
                  m.direction === 'out'
                    ? 'border-l-2 border-primary bg-primary/5'
                    : 'border-l-2 border-success bg-success/5',
                )}
              >
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                  <span>{m.direction === 'out' ? '↑ sent' : '↓ received'}</span>
                  <span>{new Date(m.ts).toLocaleTimeString()}</span>
                </div>
                <pre className="whitespace-pre-wrap break-all">{m.payload}</pre>
              </div>
            ))}
            <div ref={tailRef} />
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusDot({ status }: { status: string }) {
  const color =
    status === 'open'
      ? 'bg-success'
      : status === 'connecting'
        ? 'bg-yellow-500'
        : status === 'closed'
          ? 'bg-muted-foreground/40'
          : 'bg-muted-foreground/20';
  return <span className={cn('inline-block size-2 rounded-full', color)} />;
}
