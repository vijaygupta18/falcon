'use client';

import { useState } from 'react';

const SNIPPETS_PRE = [
  { label: 'Set environment var', code: 'pm.environment.set("token", "abc123");' },
  { label: 'Set header', code: 'pm.request.headers.add({ key: "X-Trace", value: pm.variables.replaceIn("{{$randomUUID}}") });' },
  { label: 'Use dynamic var', code: 'pm.variables.set("now", new Date().toISOString());' },
];

const SNIPPETS_TEST = [
  { label: 'Status is 200', code: 'pm.test("status 200", () => pm.expect(pm.response.status).to.equal(200));' },
  { label: 'JSON has property', code: 'pm.test("has id", () => {\n  const j = pm.response.json();\n  pm.expect(j).to.have.property("id");\n});' },
  { label: 'Save token from response', code: 'const j = pm.response.json();\npm.environment.set("token", j.token);' },
  { label: 'Response under 500ms', code: 'pm.test("fast", () => pm.expect(pm.response.responseTime).to.below(500));' },
];

export function ScriptTab({
  kind,
  value,
  onChange,
}: {
  kind: 'prerequest' | 'test';
  value: string;
  onChange: (v: string) => void;
}) {
  const snippets = kind === 'prerequest' ? SNIPPETS_PRE : SNIPPETS_TEST;
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="grid h-full grid-cols-[1fr_220px]">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        placeholder={
          kind === 'prerequest'
            ? '// Runs BEFORE the request.\n// Use pm.environment.set, pm.variables.replaceIn, etc.\n'
            : '// Runs AFTER the response.\n// pm.test("status 200", () => pm.expect(pm.response.status).to.equal(200));\n'
        }
        className="size-full resize-none border-r bg-transparent p-3 font-mono text-xs outline-none placeholder:text-muted-foreground/50"
      />
      <div className="overflow-auto p-2 text-xs">
        <div className="mb-2 px-1 text-[10px] uppercase tracking-wide text-muted-foreground">
          Snippets
        </div>
        <ul className="space-y-1">
          {snippets.map((s) => (
            <li key={s.label}>
              <button
                type="button"
                onClick={() => onChange(value ? `${value}\n\n${s.code}` : s.code)}
                className="w-full rounded px-2 py-1 text-left transition hover:bg-muted"
              >
                + {s.label}
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setShowHelp((s) => !s)}
          className="mt-3 text-[10px] text-muted-foreground underline"
        >
          {showHelp ? 'Hide' : 'pm.* reference'}
        </button>
        {showHelp && (
          <div className="mt-2 space-y-1 rounded border bg-muted/30 p-2 text-[10px] text-muted-foreground">
            <div><code>pm.request</code></div>
            <div><code>pm.response.status</code></div>
            <div><code>pm.response.json()</code></div>
            <div><code>pm.environment.set/get</code></div>
            <div><code>pm.globals.set/get</code></div>
            <div><code>pm.variables.replaceIn(s)</code></div>
            <div><code>pm.test(name, fn)</code></div>
            <div><code>pm.expect(x).to.equal/eql/above/below</code></div>
            <div><code>pm.execution.setNextRequest(name)</code></div>
          </div>
        )}
      </div>
    </div>
  );
}
