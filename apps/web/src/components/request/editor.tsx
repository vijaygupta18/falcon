'use client';

import { useState, useTransition } from 'react';
import { Send, Loader2 } from 'lucide-react';
import { sendRequest } from '@/app/actions/send';
import { MethodPicker } from './method-picker';
import { ParamsTab } from './params-tab';
import { HeadersTab } from './headers-tab';
import { BodyTab } from './body-tab';
import { AuthTab } from './auth-tab';
import { ResponsePanel } from './response-panel';
import type { KV } from './types';

const TABS = ['Params', 'Headers', 'Body', 'Auth', 'Pre-request', 'Tests', 'Settings'] as const;

export function RequestEditor() {
  const [method, setMethod] = useState('GET');
  const [url, setUrl] = useState('https://httpbin.org/get');
  const [params, setParams] = useState<KV[]>([{ key: '', value: '', enabled: true }]);
  const [headers, setHeaders] = useState<KV[]>([
    { key: 'User-Agent', value: 'Falcon/0.0.0', enabled: true },
    { key: '', value: '', enabled: true },
  ]);
  const [bodyKind, setBodyKind] = useState<'NONE' | 'RAW' | 'URLENCODED' | 'FORM_DATA'>('NONE');
  const [bodyText, setBodyText] = useState('');
  const [bodyLang, setBodyLang] = useState<'json' | 'xml' | 'text'>('json');
  const [auth, setAuth] = useState<{ type: string; [k: string]: any }>({ type: 'NONE' });
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>('Params');
  const [response, setResponse] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const send = () => {
    setError(null);
    startTransition(async () => {
      const t0 = performance.now();
      try {
        const res = await sendRequest({
          method,
          url,
          params,
          headers,
          body:
            bodyKind === 'NONE'
              ? { kind: 'NONE' }
              : bodyKind === 'RAW'
                ? { kind: 'RAW', language: bodyLang, text: bodyText }
                : bodyKind === 'URLENCODED'
                  ? { kind: 'URLENCODED', parts: [] }
                  : { kind: 'FORM_DATA', parts: [] },
          auth: auth as any,
        });
        setResponse({ ...res, _clientMs: Math.round(performance.now() - t0) });
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  return (
    <div className="grid h-full grid-rows-[auto_1fr]">
      {/* URL bar */}
      <div className="flex items-center gap-2 border-b p-3">
        <MethodPicker value={method} onChange={setMethod} />
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') send();
          }}
          placeholder="https://api.example.com/endpoint"
          className="h-9 flex-1 rounded-md border bg-muted/30 px-3 font-mono text-sm outline-none focus:border-primary"
        />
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

      {/* Body — 2-pane: editor / response */}
      <div className="grid grid-cols-2 overflow-hidden">
        <div className="flex flex-col overflow-hidden border-r">
          <div className="flex items-center gap-1 border-b px-2">
            {TABS.map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setActiveTab(t)}
                className={
                  'border-b-2 px-3 py-2 text-xs transition ' +
                  (activeTab === t
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground')
                }
              >
                {t}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-auto">
            {activeTab === 'Params' && <ParamsTab rows={params} onChange={setParams} />}
            {activeTab === 'Headers' && <HeadersTab rows={headers} onChange={setHeaders} />}
            {activeTab === 'Body' && (
              <BodyTab
                kind={bodyKind}
                onKindChange={setBodyKind}
                text={bodyText}
                onTextChange={setBodyText}
                language={bodyLang}
                onLanguageChange={setBodyLang}
              />
            )}
            {activeTab === 'Auth' && <AuthTab value={auth} onChange={setAuth} />}
            {activeTab === 'Pre-request' && <CodeStub label="Pre-request script" />}
            {activeTab === 'Tests' && <CodeStub label="Test script" />}
            {activeTab === 'Settings' && (
              <div className="p-4 text-sm text-muted-foreground">
                Per-request overrides: redirects, SSL, timeouts, proxy. Coming next.
              </div>
            )}
          </div>
        </div>

        {/* Response */}
        <ResponsePanel response={response} error={error} pending={pending} />
      </div>
    </div>
  );
}

function CodeStub({ label }: { label: string }) {
  return (
    <div className="grid h-full place-items-center px-4 text-center text-sm text-muted-foreground">
      <div>
        {label} editor — Monaco wiring next phase. Vars, <code>pm.*</code> sandbox, console + tests
        all already designed.
      </div>
    </div>
  );
}
