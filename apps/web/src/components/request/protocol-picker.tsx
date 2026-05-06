'use client';

import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronDown } from 'lucide-react';

const PROTOCOLS = [
  { id: 'HTTP', label: 'HTTP' },
  { id: 'GRAPHQL', label: 'GraphQL' },
  { id: 'WEBSOCKET', label: 'WebSocket' },
  { id: 'GRPC', label: 'gRPC' },
  { id: 'MQTT', label: 'MQTT' },
  { id: 'SOAP', label: 'SOAP' },
  { id: 'SSE', label: 'Server-Sent Events' },
] as const;

export function ProtocolPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: 'HTTP' | 'GRAPHQL' | 'WEBSOCKET' | 'GRPC' | 'MQTT' | 'SOAP' | 'SSE') => void;
}) {
  const current = PROTOCOLS.find((p) => p.id === value) ?? PROTOCOLS[0];
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          {current.label}
          <ChevronDown className="size-3" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={4}
          className="w-44 rounded-md border bg-card p-1 text-xs shadow-md"
        >
          {PROTOCOLS.map((p) => (
            <DropdownMenu.Item
              key={p.id}
              onSelect={() => onChange(p.id as any)}
              className="cursor-pointer rounded px-2 py-1.5 transition hover:bg-muted data-[highlighted]:bg-muted"
            >
              {p.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
