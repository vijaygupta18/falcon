'use client';

import { useEffect, useRef } from 'react';
import { bindDoc } from './collab';

/**
 * Two-way sync of an entire request's state to a Yjs Y.Map. When `state`
 * changes locally we write each field to the Y.Map. When the Y.Map
 * changes from a remote client, we call `onRemote` with the new state.
 *
 * This is field-granularity, not character-granularity. Two users typing
 * in the same body simultaneously will overwrite each other's chunks but
 * different fields merge cleanly, and the URL field continues to use a
 * Y.Text for character-granular CRDT (see CollabInput).
 */
export function useRequestSync<S extends Record<string, any>>(opts: {
  docName: string | undefined;
  state: S;
  onRemote: (next: Partial<S>) => void;
  /** Field names to sync. Skips anything not listed. */
  fields: (keyof S)[];
}): { collaborators: number } {
  const { docName, state, onRemote, fields } = opts;
  const lastSentRef = useRef<Record<string, string>>({});
  const applyingRemote = useRef(false);
  const release = useRef<(() => void) | null>(null);
  const collaborators = useRef(0);

  // Subscribe to remote changes.
  useEffect(() => {
    if (!docName) return;
    const { doc, provider, release: rel } = bindDoc(docName);
    const ymap = doc.getMap('request');

    const handler = (event: any) => {
      if (applyingRemote.current) return;
      const patch: Partial<S> = {};
      for (const key of event.keys.keys()) {
        if (!fields.includes(key as keyof S)) continue;
        const raw = ymap.get(key) as string | undefined;
        if (raw === undefined) continue;
        try {
          (patch as any)[key] = JSON.parse(raw);
        } catch {
          (patch as any)[key] = raw;
        }
      }
      if (Object.keys(patch).length > 0) {
        applyingRemote.current = true;
        onRemote(patch);
        // Allow the React update to land before we re-enable outbound writes.
        setTimeout(() => {
          applyingRemote.current = false;
        }, 0);
      }
    };
    ymap.observe(handler);
    const aware = () => {
      collaborators.current = provider.awareness.getStates().size;
    };
    provider.awareness.on('change', aware);
    aware();

    release.current = () => {
      ymap.unobserve(handler);
      provider.awareness.off('change', aware);
      rel();
    };
    return () => {
      release.current?.();
      release.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docName]);

  // Push local changes outward.
  useEffect(() => {
    if (!docName || applyingRemote.current) return;
    const { doc, release: rel } = bindDoc(docName);
    const ymap = doc.getMap('request');
    doc.transact(() => {
      for (const key of fields) {
        const value = state[key];
        const serialized = JSON.stringify(value ?? null);
        if (lastSentRef.current[key as string] === serialized) continue;
        lastSentRef.current[key as string] = serialized;
        ymap.set(key as string, serialized);
      }
    });
    rel();
  }, [docName, state, fields]);

  return { collaborators: collaborators.current };
}
