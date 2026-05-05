'use client';

import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

const COLLAB_URL = process.env.NEXT_PUBLIC_COLLAB_URL ?? 'ws://localhost:3002';

interface Bound {
  doc: Y.Doc;
  provider: WebsocketProvider;
  refCount: number;
}

const cache = new Map<string, Bound>();

/** Returns a shared Yjs doc + WebSocket provider for the given doc name. */
export function bindDoc(name: string): { doc: Y.Doc; provider: WebsocketProvider; release: () => void } {
  let entry = cache.get(name);
  if (!entry) {
    const doc = new Y.Doc();
    const provider = new WebsocketProvider(COLLAB_URL, name, doc);
    entry = { doc, provider, refCount: 0 };
    cache.set(name, entry);
  }
  entry.refCount += 1;
  return {
    doc: entry.doc,
    provider: entry.provider,
    release: () => {
      const e = cache.get(name);
      if (!e) return;
      e.refCount -= 1;
      if (e.refCount <= 0) {
        e.provider.destroy();
        cache.delete(name);
      }
    },
  };
}
