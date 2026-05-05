'use client';

import { useEffect, useRef, useState } from 'react';
import { bindDoc } from '@/lib/collab';

/**
 * Drop-in `<input>` replacement that syncs its value via Yjs when given
 * a `docName` and `field`. Used in the request editor for the URL field
 * so multiple browsers editing the same saved request stay in sync.
 *
 * If `docName` is undefined (unsaved request), behaves as a plain input.
 */
export function CollabInput({
  docName,
  field,
  value,
  onChange,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & {
  docName?: string;
  field: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const ytextRef = useRef<{ release: () => void } | null>(null);
  const [collaborators, setCollaborators] = useState(0);

  useEffect(() => {
    if (!docName) return;
    const { doc, provider, release } = bindDoc(docName);
    const ytext = doc.getText(field);

    // First-mount sync: if the doc already has content, prefer it; else seed from local.
    const initial = ytext.toString();
    if (initial && initial !== value) onChange(initial);
    else if (!initial && value) ytext.insert(0, value);

    const observer = () => {
      const next = ytext.toString();
      onChange(next);
    };
    ytext.observe(observer);

    const updateAwareness = () => {
      setCollaborators(provider.awareness.getStates().size);
    };
    provider.awareness.on('change', updateAwareness);
    updateAwareness();

    ytextRef.current = {
      release: () => {
        ytext.unobserve(observer);
        provider.awareness.off('change', updateAwareness);
        release();
      },
    };

    return () => {
      ytextRef.current?.release();
      ytextRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docName, field]);

  const handleChange = (next: string) => {
    onChange(next);
    if (!docName) return;
    const { doc, release } = bindDoc(docName);
    const ytext = doc.getText(field);
    if (ytext.toString() !== next) {
      doc.transact(() => {
        ytext.delete(0, ytext.length);
        ytext.insert(0, next);
      });
    }
    release();
  };

  return (
    <div className="relative flex-1">
      <input
        {...rest}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
      />
      {docName && collaborators > 1 && (
        <div
          className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-success/20 px-1.5 py-0.5 text-[9px] font-medium text-success"
          title={`${collaborators} collaborators on this request`}
        >
          ●{collaborators}
        </div>
      )}
    </div>
  );
}
