'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Send, Loader2, Save, Code2 } from 'lucide-react';
import { sendRequest } from '@/app/actions/send';
import { saveRequest } from '@/app/actions/collections';
import { MethodPicker } from './method-picker';
import { ParamsTab } from './params-tab';
import { HeadersTab } from './headers-tab';
import { BodyTab } from './body-tab';
import { AuthTab } from './auth-tab';
import { ScriptTab } from './script-tab';
import { ResponsePanel } from './response-panel';
import { CodeGenDialog } from './code-gen';
import { SaveDialog } from './save-dialog';
import { ProtocolPicker } from './protocol-picker';
import { WsEditor } from './ws-editor';
import { GraphQlEditor } from './graphql-editor';
import { GrpcEditor } from './grpc-editor';
import { MqttEditor } from './mqtt-editor';
import { SseEditor } from './sse-editor';
import { SoapEditor } from './soap-editor';
import { CollabInput } from './collab-input';
import { useRequestSync } from '@/lib/use-request-sync';
import type { KV } from './types';

const TABS = ['Params', 'Headers', 'Body', 'Auth', 'Pre-request', 'Tests', 'Settings'] as const;

interface InitialRequest {
  id?: string;
  collectionId?: string;
  folderId?: string | null;
  name?: string;
  method?: string;
  url?: string;
  params?: KV[];
  headers?: KV[];
  body?: any;
  auth?: any;
  preRequestScript?: string;
  testScript?: string;
}

interface CollectionSlim {
  id: string;
  name: string;
}

export function RequestEditor({
  initial = {},
  collections = [],
}: {
  initial?: InitialRequest;
  collections?: CollectionSlim[];
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name ?? 'Untitled request');
  const [savedId, setSavedId] = useState<string | null>(initial.id ?? null);
  const [collectionId, setCollectionId] = useState(initial.collectionId ?? '');
  const [folderId, setFolderId] = useState(initial.folderId ?? null);
  const [protocol, setProtocol] = useState<'HTTP' | 'GRAPHQL' | 'WEBSOCKET'>('HTTP');

  const [method, setMethod] = useState(initial.method ?? 'GET');
  const [url, setUrl] = useState(initial.url ?? 'https://httpbin.org/get');
  const [params, setParams] = useState<KV[]>(
    initial.params?.length ? initial.params : [{ key: '', value: '', enabled: true }],
  );
  const [headers, setHeaders] = useState<KV[]>(
    initial.headers?.length
      ? initial.headers
      : [
          { key: 'User-Agent', value: 'Falcon/0.0.0', enabled: true },
          { key: '', value: '', enabled: true },
        ],
  );

  const initialBody = initial.body ?? { kind: 'NONE' };
  const [bodyKind, setBodyKind] = useState<
    'NONE' | 'RAW' | 'URLENCODED' | 'FORM_DATA'
  >(initialBody.kind ?? 'NONE');
  const [bodyText, setBodyText] = useState(initialBody.kind === 'RAW' ? initialBody.text ?? '' : '');
  const [bodyLang, setBodyLang] = useState<'json' | 'xml' | 'text'>(
    initialBody.kind === 'RAW' && initialBody.language ? initialBody.language : 'json',
  );
  const [urlencoded, setUrlencoded] = useState<KV[]>(
    initialBody.kind === 'URLENCODED'
      ? initialBody.parts
      : [{ key: '', value: '', enabled: true }],
  );
  const [formdata, setFormdata] = useState<KV[]>(
    initialBody.kind === 'FORM_DATA'
      ? initialBody.parts
      : [{ key: '', value: '', enabled: true }],
  );

  const [auth, setAuth] = useState<{ type: string; [k: string]: any }>(
    initial.auth ?? { type: 'NONE' },
  );
  const [preScript, setPreScript] = useState(initial.preRequestScript ?? '');
  const [testScript, setTestScript] = useState(initial.testScript ?? '');

  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>('Params');
  const [response, setResponse] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [savePending, startSave] = useTransition();
  const [showCodeGen, setShowCodeGen] = useState(false);
  const [showSave, setShowSave] = useState(false);

  // Real-time collab on every field for saved requests.
  useRequestSync({
    docName: savedId ? `request:${savedId}` : undefined,
    fields: ['method', 'headers', 'params', 'bodyKind', 'bodyText', 'bodyLang', 'auth', 'preScript', 'testScript'] as const,
    state: { method, headers, params, bodyKind, bodyText, bodyLang, auth, preScript, testScript } as any,
    onRemote: (patch) => {
      if (patch.method !== undefined) setMethod(patch.method as any);
      if (patch.headers !== undefined) setHeaders(patch.headers as any);
      if (patch.params !== undefined) setParams(patch.params as any);
      if (patch.bodyKind !== undefined) setBodyKind(patch.bodyKind as any);
      if (patch.bodyText !== undefined) setBodyText(patch.bodyText as any);
      if (patch.bodyLang !== undefined) setBodyLang(patch.bodyLang as any);
      if (patch.auth !== undefined) setAuth(patch.auth as any);
      if (patch.preScript !== undefined) setPreScript(patch.preScript as any);
      if (patch.testScript !== undefined) setTestScript(patch.testScript as any);
    },
  });

  const buildBody = () =>
    bodyKind === 'NONE'
      ? { kind: 'NONE' }
      : bodyKind === 'RAW'
        ? { kind: 'RAW', language: bodyLang, text: bodyText }
        : bodyKind === 'URLENCODED'
          ? { kind: 'URLENCODED', parts: urlencoded.filter((p) => p.key) }
          : { kind: 'FORM_DATA', parts: formdata.filter((p) => p.key) };

  const buildDescriptor = () => ({
    protocol: 'HTTP' as const,
    method,
    url,
    params: params.filter((p) => p.key),
    headers: headers.filter((h) => h.key),
    pathVars: [],
    body: buildBody() as any,
    auth: auth as any,
    settings: {
      followRedirects: true,
      maxRedirects: 10,
      sslVerify: true,
      timeoutMs: 60_000,
      encoding: 'utf8' as const,
      cookieJar: true,
      decompress: true,
    },
  });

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
          body: buildBody(),
          auth,
          preRequestScript: preScript,
          testScript,
        });
        setResponse({ ...res, _clientMs: Math.round(performance.now() - t0) });
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  const save = (target: { collectionId: string; folderId?: string; name: string }) => {
    startSave(async () => {
      const r = await saveRequest({
        id: savedId ?? undefined,
        collectionId: target.collectionId,
        folderId: target.folderId,
        name: target.name,
        method,
        url,
        headers,
        params,
        body: buildBody(),
        authConfig: auth,
        preRequestScript: preScript,
        testScript,
      });
      setSavedId(r.id);
      setName(target.name);
      setCollectionId(target.collectionId);
      setFolderId(target.folderId ?? null);
      setShowSave(false);
      if (!savedId) router.replace(`/app/r/${r.id}`);
      else router.refresh();
    });
  };

  return (
    <div className="grid h-full grid-rows-[auto_1fr]">
      <div className="border-b">
        <div className="flex items-center gap-2 px-3 pt-2.5 text-xs">
          <ProtocolPicker value={protocol} onChange={setProtocol} />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-6 max-w-md rounded bg-transparent px-1 font-medium outline-none focus:bg-muted"
          />
          {savedId ? (
            <span className="text-muted-foreground">· saved</span>
          ) : (
            <span className="text-muted-foreground/70">· unsaved</span>
          )}
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowCodeGen(true)}
              className="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <Code2 className="size-3" /> Code
            </button>
            <button
              type="button"
              onClick={() => {
                if (savedId && collectionId) {
                  save({ collectionId, folderId: folderId ?? undefined, name });
                } else {
                  setShowSave(true);
                }
              }}
              disabled={savePending}
              className="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              {savePending ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}
              Save
            </button>
          </div>
        </div>

        {protocol !== 'HTTP' && (
          <div className="px-3 py-2 text-xs text-muted-foreground">
            {protocol === 'GRAPHQL'
              ? 'GraphQL: write your query, set variables, send.'
              : 'WebSocket: connect, send/receive messages.'}
          </div>
        )}

        {protocol === 'HTTP' && (
        <div className="flex items-center gap-2 px-3 pt-2 pb-3">
          <MethodPicker value={method} onChange={setMethod} />
          <CollabInput
            docName={savedId ? `request:${savedId}` : undefined}
            field="url"
            value={url}
            onChange={setUrl}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') send();
            }}
            placeholder="https://api.example.com/endpoint  (use {{var}} for environment vars)"
            className="h-9 w-full rounded-md border bg-muted/30 px-3 font-mono text-sm outline-none focus:border-primary"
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
        )}
      </div>

      {protocol === 'WEBSOCKET' && <WsEditor />}
      {protocol === 'GRAPHQL' && <GraphQlEditor />}
      {protocol === 'GRPC' && <GrpcEditor />}
      {protocol === 'MQTT' && <MqttEditor />}
      {protocol === 'SSE' && <SseEditor />}
      {protocol === 'SOAP' && <SoapEditor />}
      {protocol === 'HTTP' && (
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
                {t === 'Pre-request' && preScript.trim() && <span className="ml-1 inline-block size-1.5 rounded-full bg-primary" />}
                {t === 'Tests' && testScript.trim() && <span className="ml-1 inline-block size-1.5 rounded-full bg-primary" />}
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
                urlencoded={urlencoded}
                onUrlencodedChange={setUrlencoded}
                formdata={formdata}
                onFormdataChange={setFormdata}
              />
            )}
            {activeTab === 'Auth' && <AuthTab value={auth} onChange={setAuth} />}
            {activeTab === 'Pre-request' && (
              <ScriptTab
                kind="prerequest"
                value={preScript}
                onChange={setPreScript}
              />
            )}
            {activeTab === 'Tests' && (
              <ScriptTab kind="test" value={testScript} onChange={setTestScript} />
            )}
            {activeTab === 'Settings' && (
              <div className="p-4 text-sm text-muted-foreground">
                Per-request overrides: redirects, SSL, timeouts, proxy. Coming next.
              </div>
            )}
          </div>
        </div>
        <ResponsePanel
          response={response}
          error={error}
          pending={pending}
          requestId={savedId ?? undefined}
          requestSnapshot={buildDescriptor()}
        />
      </div>
      )}

      <CodeGenDialog
        open={showCodeGen}
        onOpenChange={setShowCodeGen}
        request={buildDescriptor()}
      />
      <SaveDialog
        open={showSave}
        onOpenChange={setShowSave}
        collections={collections}
        defaultName={name}
        onSave={save}
      />
    </div>
  );
}
