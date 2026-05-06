import type { RequestDescriptor } from '@falcon/types';
import { buildType1 } from './ntlm-msg';

interface NtlmAuth {
  type: 'NTLM';
  username: string;
  password: string;
  domain?: string;
  workstation?: string;
}

/**
 * Type-1 NEGOTIATE message. Server replies 401 with a Type-2 CHALLENGE
 * (parsed in execute.ts). Type-3 AUTHENTICATE is computed there from the
 * challenge + credentials and sent on the retry.
 */
export async function applyNtlm(
  _req: RequestDescriptor,
  _target: URL,
  headers: Map<string, string>,
  auth: NtlmAuth,
): Promise<void> {
  const t1 = buildType1(auth.domain ?? '', auth.workstation ?? '');
  headers.set('authorization', `NTLM ${t1.toString('base64')}`);
}
