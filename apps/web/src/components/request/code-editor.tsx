'use client';

import dynamic from 'next/dynamic';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

const Monaco = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-xs text-muted-foreground">Loading editor…</div>
  ),
});

interface CodeEditorProps {
  value: string;
  onChange: (v: string) => void;
  language?: 'json' | 'xml' | 'html' | 'javascript' | 'typescript' | 'plaintext' | 'graphql';
  readOnly?: boolean;
  placeholder?: string;
  className?: string;
  height?: string;
}

export function CodeEditor({
  value,
  onChange,
  language = 'plaintext',
  readOnly = false,
  className,
}: CodeEditorProps) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div className={className ?? 'h-full w-full'}>
      {mounted && (
        <Monaco
          value={value}
          onChange={(v) => onChange(v ?? '')}
          language={language}
          theme={resolvedTheme === 'light' ? 'vs' : 'vs-dark'}
          options={{
            readOnly,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            renderLineHighlight: 'none',
            lineNumbers: 'on',
            lineNumbersMinChars: 3,
            folding: false,
            glyphMargin: false,
            padding: { top: 8, bottom: 8 },
            fontSize: 12,
            fontFamily: 'ui-monospace, SFMono-Regular, "JetBrains Mono", Menlo, monospace',
            scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
            tabSize: 2,
            wordWrap: 'on',
            automaticLayout: true,
            'semanticHighlighting.enabled': true,
          }}
        />
      )}
    </div>
  );
}
