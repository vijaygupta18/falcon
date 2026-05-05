'use client';

import { useState, useTransition } from 'react';
import { Send, Loader2, Database } from 'lucide-react';
import { sendRequest } from '@/app/actions/send';
import { ResponsePanel } from './response-panel';
import { KVTable } from './kv-table';
import type { KV } from './types';

const SAMPLE = `query GetCountry($code: ID!) {
  country(code: $code) {
    name
    capital
    currency
  }
}`;

export function GraphQlEditor() {
  const [url, setUrl] = useState('https://countries.trevorblades.com/');
  const [headers, setHeaders] = useState<KV[]>([
    { key: 'Content-Type', value: 'application/json', enabled: true },
    { key: '', value: '', enabled: true },
  ]);
  const [query, setQuery] = useState(SAMPLE);
  const [variables, setVariables] = useState('{\n  "code": "IN"\n}');
  const [response, setResponse] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<'query' | 'variables' | 'headers'>('query');
  const [schema, setSchema] = useState<any | null>(null);

  const send = () => {
    setError(null);
    let parsedVars: Record<string, unknown> | undefined;
    try {
      parsedVars = variables.trim() ? JSON.parse(variables) : undefined;
    } catch (e) {
      setError(`Invalid JSON in variables: ${(e as Error).message}`);
      return;
    }
    start(async () => {
      const t0 = performance.now();
      try {
        const res = await sendRequest({
          method: 'POST',
          url,
          params: [],
          headers,
          body: { kind: 'GRAPHQL', query, variables: parsedVars },
          auth: { type: 'NONE' },
        });
        setResponse({ ...res, _clientMs: Math.round(performance.now() - t0) });
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  const introspect = () => {
    setError(null);
    start(async () => {
      try {
        const res = await sendRequest({
          method: 'POST',
          url,
          params: [],
          headers,
          body: {
            kind: 'GRAPHQL',
            query:
              'query Introspect { __schema { types { name kind description fields { name } } } }',
          },
          auth: { type: 'NONE' },
        });
        const json = res.bodyText ? JSON.parse(res.bodyText) : null;
        setSchema(json?.data?.__schema ?? null);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  return (
    <div className="grid h-full grid-rows-[auto_1fr]">
      <div className="border-b px-3 pt-2.5 pb-3">
        <div className="flex items-center gap-2">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://api.example.com/graphql"
            className="h-9 flex-1 rounded-md border bg-muted/30 px-3 font-mono text-sm outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={introspect}
            disabled={pending}
            className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm transition hover:bg-muted disabled:opacity-50"
          >
            <Database className="size-3.5" />
            Schema
          </button>
          <button
            type="button"
            onClick={send}
            disabled={pending}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-3.5" />}
            Send
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 overflow-hidden">
        <div className="flex flex-col overflow-hidden border-r">
          <div className="flex items-center gap-1 border-b px-2">
            {(['query', 'variables', 'headers'] as const).map((t) => (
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
                {t === 'query' ? 'Query' : t === 'variables' ? 'Variables' : 'Headers'}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-hidden">
            {tab === 'query' && (
              <textarea
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') send();
                }}
                spellCheck={false}
                className="size-full resize-none bg-transparent p-3 font-mono text-xs outline-none"
              />
            )}
            {tab === 'variables' && (
              <textarea
                value={variables}
                onChange={(e) => setVariables(e.target.value)}
                spellCheck={false}
                className="size-full resize-none bg-transparent p-3 font-mono text-xs outline-none"
              />
            )}
            {tab === 'headers' && <KVTable rows={headers} onChange={setHeaders} />}
          </div>
        </div>

        <div className="flex flex-col overflow-hidden">
          {schema ? (
            <SchemaPane schema={schema} onClose={() => setSchema(null)} />
          ) : (
            <ResponsePanel response={response} error={error} pending={pending} />
          )}
        </div>
      </div>
    </div>
  );
}

function SchemaPane({ schema, onClose }: { schema: any; onClose: () => void }) {
  const types = (schema.types ?? []).filter(
    (t: any) => !t.name.startsWith('__') && (t.kind === 'OBJECT' || t.kind === 'INTERFACE'),
  );
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b px-3 py-2 text-xs">
        <span>Schema · {types.length} types</span>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          close
        </button>
      </div>
      <div className="flex-1 overflow-auto p-3 font-mono text-[11px]">
        {types.map((t: any) => (
          <div key={t.name} className="mb-3">
            <div className="font-bold">{t.name}</div>
            {t.description && (
              <div className="mt-0.5 text-muted-foreground">{t.description}</div>
            )}
            <ul className="mt-1 ml-3">
              {(t.fields ?? []).map((f: any) => (
                <li key={f.name} className="text-muted-foreground">
                  · {f.name}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
