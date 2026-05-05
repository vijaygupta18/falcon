'use client';

import { KVTable } from './kv-table';
import type { KV } from './types';

export function ParamsTab({ rows, onChange }: { rows: KV[]; onChange: (r: KV[]) => void }) {
  return <KVTable rows={rows} onChange={onChange} keyPlaceholder="Param" />;
}
