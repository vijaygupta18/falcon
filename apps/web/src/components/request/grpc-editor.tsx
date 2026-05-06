'use client';

import { useState, useTransition } from 'react';
import { Loader2, Send, Database } from 'lucide-react';
import { CodeEditor } from './code-editor';

const SAMPLE_PROTO = `syntax = "proto3";
package helloworld;

service Greeter {
  rpc SayHello (HelloRequest) returns (HelloReply);
}

message HelloRequest { string name = 1; }
message HelloReply { string message = 1; }`;

export function GrpcEditor() {
  const [endpoint, setEndpoint] = useState('grpc-server.example.com:443');
  const [proto, setProto] = useState(SAMPLE_PROTO);
  const [services, setServices] = useState<Array<{ service: string; methods: string[] }>>([]);
  const [serviceName, setServiceName] = useState('');
  const [methodName, setMethodName] = useState('');
  const [insecure, setInsecure] = useState(false);
  const [message, setMessage] = useState('{\n  "name": "Falcon"\n}');
  const [response, setResponse] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<'proto' | 'message'>('proto');

  const parse = () =>
    start(async () => {
      setError(null);
      try {
        const r = await fetch('http://localhost:3001/grpc/parse', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ protoSource: proto }),
        });
        const j = await r.json();
        if (j.error) throw new Error(j.error);
        setServices(j.services);
        if (j.services[0]) {
          setServiceName(j.services[0].service);
          setMethodName(j.services[0].methods[0]);
        }
      } catch (e) {
        setError((e as Error).message);
      }
    });

  const send = () =>
    start(async () => {
      setError(null);
      let parsedMsg: any;
      try {
        parsedMsg = message.trim() ? JSON.parse(message) : {};
      } catch (e) {
        setError(`bad message JSON: ${(e as Error).message}`);
        return;
      }
      const r = await fetch('http://localhost:3001/grpc/execute', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          protoSource: proto,
          serviceName,
          methodName,
          endpoint,
          message: parsedMsg,
          insecure,
        }),
      });
      const j = await r.json();
      setResponse(j);
    });

  return (
    <div className="grid h-full grid-rows-[auto_1fr]">
      <div className="border-b px-3 pt-2.5 pb-3">
        <div className="flex items-center gap-2">
          <input
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            placeholder="host:port"
            className="h-9 flex-1 rounded-md border bg-muted/30 px-3 font-mono text-sm outline-none focus:border-primary"
          />
          <select
            value={serviceName}
            onChange={(e) => setServiceName(e.target.value)}
            className="h-9 rounded-md border bg-muted/30 px-2 text-sm"
          >
            {services.length === 0 && <option value="">— parse first —</option>}
            {services.map((s) => (
              <option key={s.service} value={s.service}>{s.service}</option>
            ))}
          </select>
          <select
            value={methodName}
            onChange={(e) => setMethodName(e.target.value)}
            className="h-9 rounded-md border bg-muted/30 px-2 text-sm"
          >
            {(services.find((s) => s.service === serviceName)?.methods ?? []).map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <label className="flex items-center gap-1 text-xs text-muted-foreground">
            <input type="checkbox" checked={insecure} onChange={(e) => setInsecure(e.target.checked)} />
            insecure
          </label>
          <button
            type="button"
            onClick={parse}
            disabled={pending}
            className="inline-flex h-9 items-center gap-1 rounded-md border px-3 text-sm hover:bg-muted disabled:opacity-50"
          >
            <Database className="size-3.5" /> Parse
          </button>
          <button
            type="button"
            onClick={send}
            disabled={pending || !serviceName || !methodName}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-3.5" />}
            Invoke
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 overflow-hidden">
        <div className="flex flex-col overflow-hidden border-r">
          <div className="flex items-center gap-1 border-b px-2">
            {(['proto', 'message'] as const).map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setTab(t)}
                className={
                  'border-b-2 px-3 py-2 text-xs transition ' +
                  (tab === t
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground')
                }
              >
                {t === 'proto' ? '.proto' : 'Message JSON'}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-hidden">
            {tab === 'proto' ? (
              <CodeEditor value={proto} onChange={setProto} language="plaintext" />
            ) : (
              <CodeEditor value={message} onChange={setMessage} language="json" />
            )}
          </div>
        </div>
        <div className="flex flex-col overflow-auto p-3 text-xs">
          {error && (
            <div className="mb-2 rounded border border-destructive/30 bg-destructive/10 p-2 text-destructive">
              {error}
            </div>
          )}
          {!response && !pending && (
            <div className="grid h-full place-items-center text-muted-foreground">
              Parse your .proto, pick a method, fill in JSON, and Invoke.
            </div>
          )}
          {response && (
            <div className="space-y-2">
              <div className={response.ok ? 'text-success' : 'text-destructive'}>
                {response.ok ? '✓ OK' : `✗ ${response.error}`}{' '}
                <span className="text-muted-foreground">· {response.durationMs} ms</span>
              </div>
              {response.response && (
                <pre className="rounded bg-muted/30 p-2 font-mono">
                  {JSON.stringify(response.response, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
