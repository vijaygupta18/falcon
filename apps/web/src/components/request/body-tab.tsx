'use client';

import { KVTable } from './kv-table';
import type { KV } from './types';

const KINDS = [
  { id: 'NONE', label: 'none' },
  { id: 'RAW', label: 'raw' },
  { id: 'URLENCODED', label: 'x-www-form-urlencoded' },
  { id: 'FORM_DATA', label: 'form-data' },
] as const;

const LANGS = ['json', 'xml', 'text'] as const;

export function BodyTab({
  kind,
  onKindChange,
  text,
  onTextChange,
  language,
  onLanguageChange,
  urlencoded,
  onUrlencodedChange,
  formdata,
  onFormdataChange,
}: {
  kind: 'NONE' | 'RAW' | 'URLENCODED' | 'FORM_DATA';
  onKindChange: (k: 'NONE' | 'RAW' | 'URLENCODED' | 'FORM_DATA') => void;
  text: string;
  onTextChange: (t: string) => void;
  language: 'json' | 'xml' | 'text';
  onLanguageChange: (l: 'json' | 'xml' | 'text') => void;
  urlencoded: KV[];
  onUrlencodedChange: (rows: KV[]) => void;
  formdata: KV[];
  onFormdataChange: (rows: KV[]) => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b px-3 py-2 text-xs">
        {KINDS.map((k) => (
          <label key={k.id} className="flex items-center gap-1.5">
            <input
              type="radio"
              name="body-kind"
              checked={kind === k.id}
              onChange={() => onKindChange(k.id)}
              className="size-3 accent-primary"
            />
            <span>{k.label}</span>
          </label>
        ))}
        {kind === 'RAW' && (
          <select
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as 'json' | 'xml' | 'text')}
            className="ml-auto rounded border bg-transparent px-2 py-0.5 text-xs"
          >
            {LANGS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        )}
      </div>
      <div className="flex-1 overflow-auto">
        {kind === 'RAW' && (
          <textarea
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            spellCheck={false}
            placeholder={language === 'json' ? '{\n  "key": "value"\n}' : 'Body…'}
            className="size-full resize-none bg-transparent p-3 font-mono text-xs outline-none placeholder:text-muted-foreground/50"
          />
        )}
        {kind === 'NONE' && (
          <div className="grid h-full place-items-center text-xs text-muted-foreground">
            This request does not have a body.
          </div>
        )}
        {kind === 'URLENCODED' && (
          <KVTable rows={urlencoded} onChange={onUrlencodedChange} keyPlaceholder="Key" />
        )}
        {kind === 'FORM_DATA' && (
          <KVTable rows={formdata} onChange={onFormdataChange} keyPlaceholder="Field" />
        )}
      </div>
    </div>
  );
}
