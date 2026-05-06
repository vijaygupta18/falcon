'use client';

import { useState, useTransition } from 'react';
import { Send, Loader2, FileCode2 } from 'lucide-react';
import { sendRequest } from '@/app/actions/send';
import { ResponsePanel } from './response-panel';
import { CodeEditor } from './code-editor';

const SAMPLE_ENVELOPE = `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope
  xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
  xmlns:web="http://www.dataaccess.com/webservicesserver/">
  <soap:Header/>
  <soap:Body>
    <web:NumberToWords>
      <web:ubiNum>500</web:ubiNum>
    </web:NumberToWords>
  </soap:Body>
</soap:Envelope>`;

export function SoapEditor() {
  const [url, setUrl] = useState('https://www.dataaccess.com/webservicesserver/NumberConversion.wso');
  const [soapAction, setSoapAction] = useState('http://www.dataaccess.com/webservicesserver/NumberToWords');
  const [envelope, setEnvelope] = useState(SAMPLE_ENVELOPE);
  const [response, setResponse] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      setError(null);
      const t0 = performance.now();
      try {
        const res = await sendRequest({
          method: 'POST',
          url,
          params: [],
          headers: [
            { key: 'Content-Type', value: 'text/xml; charset=utf-8', enabled: true },
            { key: 'SOAPAction', value: soapAction, enabled: true },
          ],
          body: { kind: 'RAW', language: 'xml', text: envelope },
          auth: { type: 'NONE' },
        });
        setResponse({ ...res, _clientMs: Math.round(performance.now() - t0) });
      } catch (e) {
        setError((e as Error).message);
      }
    });

  return (
    <div className="grid h-full grid-rows-[auto_1fr]">
      <div className="border-b px-3 pt-2.5 pb-3">
        <div className="flex items-center gap-2">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://service.example.com/svc.asmx"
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
        <div className="mt-2 flex items-center gap-2 text-xs">
          <FileCode2 className="size-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">SOAPAction:</span>
          <input
            value={soapAction}
            onChange={(e) => setSoapAction(e.target.value)}
            placeholder="namespace/operation"
            className="h-7 flex-1 rounded border bg-muted/30 px-2 font-mono outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 overflow-hidden">
        <div className="border-r overflow-hidden">
          <CodeEditor value={envelope} onChange={setEnvelope} language="xml" />
        </div>
        <ResponsePanel response={response} error={error} pending={pending} />
      </div>
    </div>
  );
}
