import type { RequestDescriptor } from '@falcon/types';

interface NtlmAuth {
  type: 'NTLM';
  username: string;
  password: string;
  domain?: string;
  workstation?: string;
}

/**
 * NTLM is a 3-step challenge: NEGOTIATE → CHALLENGE → AUTHENTICATE.
 * The full handshake requires multiple HTTP round-trips with the same TCP connection.
 * For v1 we implement the type-1 NEGOTIATE message; the proxy retry loop is wired in execute.ts (TODO).
 */
export async function applyNtlm(
  _req: RequestDescriptor,
  _target: URL,
  headers: Map<string, string>,
  _auth: NtlmAuth,
): Promise<void> {
  // TODO: full NTLM implementation. For now, send the negotiate header to trigger the challenge.
  // The actual handshake will be completed by a wrapper in execute.ts using `httpntlm` semantics.
  headers.set(
    'authorization',
    'NTLM TlRMTVNTUAABAAAAB4IIogAAAAAAAAAAAAAAAAAAAAAGAbEdAAAADw==',
  );
}
