'use client';

import { useEffect, useRef, useState } from 'react';
import { Plug, X, Send, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';

const BRIDGE = 'ws://localhost:3001/mqtt-bridge';

interface Msg {
  direction: 'in' | 'out';
  topic: string;
  payload: string;
  ts: number;
}

export function MqttEditor() {
  const [brokerUrl, setBrokerUrl] = useState('mqtt://broker.hivemq.com:1883');
  const [clientId, setClientId] = useState('falcon-' + Math.random().toString(36).slice(2, 8));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [topic, setTopic] = useState('falcon/test');
  const [pubPayload, setPubPayload] = useState('hello');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'closed'>('idle');
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const tail = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => wsRef.current?.close(), []);
  useEffect(() => tail.current?.scrollIntoView({ block: 'end' }), [messages]);

  const connect = () => {
    setError(null);
    setStatus('connecting');
    setMessages([]);
    const w = new WebSocket(BRIDGE);
    wsRef.current = w;
    w.onopen = () =>
      w.send(JSON.stringify({ type: 'connect', brokerUrl, clientId, username, password }));
    w.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.type === 'connected') setStatus('connected');
      else if (m.type === 'message') setMessages((prev) => [...prev, m]);
      else if (m.type === 'error') setError(m.message);
      else if (m.type === 'close') setStatus('closed');
    };
    w.onclose = () => setStatus('closed');
  };

  const disconnect = () => wsRef.current?.send(JSON.stringify({ type: 'disconnect' }));
  const subscribe = () => wsRef.current?.send(JSON.stringify({ type: 'subscribe', topic }));
  const publish = () => wsRef.current?.send(JSON.stringify({ type: 'publish', topic, payload: pubPayload }));

  return (
    <div className="grid h-full grid-rows-[auto_auto_1fr]">
      <div className="border-b px-3 pt-2.5 pb-3">
        <div className="flex items-center gap-2">
          <input
            value={brokerUrl}
            onChange={(e) => setBrokerUrl(e.target.value)}
            placeholder="mqtt://broker.example.com:1883"
            disabled={status === 'connected'}
            className="h-9 flex-1 rounded-md border bg-muted/30 px-3 font-mono text-sm outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={status === 'connected' ? disconnect : connect}
            disabled={status === 'connecting'}
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-md px-4 text-sm font-medium',
              status === 'connected' ? 'bg-destructive text-white' : 'bg-primary text-primary-foreground',
            )}
          >
            {status === 'connected' ? <X className="size-3.5" /> : <Plug className="size-3.5" />}
            {status === 'connected' ? 'Disconnect' : status === 'connecting' ? 'Connecting…' : 'Connect'}
          </button>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
          <input
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder="client ID"
            className="h-7 rounded border bg-muted/30 px-2 outline-none"
          />
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username (opt)"
            className="h-7 rounded border bg-muted/30 px-2 outline-none"
          />
          <input
            value={password}
            type="password"
            onChange={(e) => setPassword(e.target.value)}
            placeholder="password (opt)"
            className="h-7 rounded border bg-muted/30 px-2 outline-none"
          />
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          status: {status} {error && <span className="text-destructive">· {error}</span>}
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto_auto] gap-2 border-b px-3 py-2 text-xs">
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="topic/path"
          className="h-8 rounded border bg-muted/30 px-2 font-mono outline-none"
        />
        <button
          type="button"
          onClick={subscribe}
          disabled={status !== 'connected'}
          className="h-8 rounded-md border px-3 hover:bg-muted disabled:opacity-50"
        >
          Subscribe
        </button>
        <div className="flex gap-1">
          <input
            value={pubPayload}
            onChange={(e) => setPubPayload(e.target.value)}
            placeholder="payload"
            className="h-8 w-40 rounded border bg-muted/30 px-2 font-mono outline-none"
          />
          <button
            type="button"
            onClick={publish}
            disabled={status !== 'connected'}
            className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-primary-foreground disabled:opacity-50"
          >
            <Send className="size-3" /> Publish
          </button>
        </div>
      </div>

      <div className="overflow-auto p-2">
        {messages.length === 0 && (
          <div className="grid h-full place-items-center text-xs text-muted-foreground">
            Subscribe to a topic, or publish a message.
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={cn(
              'mb-1 rounded p-2 font-mono text-[11px]',
              m.direction === 'out' ? 'border-l-2 border-primary bg-primary/5' : 'border-l-2 border-success bg-success/5',
            )}
          >
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
              {m.direction === 'out' ? '↑ pub' : '↓ sub'} · {m.topic} · {new Date(m.ts).toLocaleTimeString()}
            </div>
            <pre className="mt-1 whitespace-pre-wrap break-all">{m.payload}</pre>
          </div>
        ))}
        <div ref={tail} />
      </div>
    </div>
  );
}
