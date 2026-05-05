import { createSign } from 'node:crypto';

interface AsapAuth {
  type: 'ASAP';
  issuer: string;
  subject?: string;
  audience: string;
  keyId: string;
  privateKey: string;
  algorithm?: 'RS256' | 'ES256';
  expiresIn?: number;
  claims?: Record<string, unknown>;
}

/** Atlassian Service Authentication Protocol — JWT with `kid`. */
export async function applyAsap(headers: Map<string, string>, auth: AsapAuth): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + (auth.expiresIn ?? 60);
  const header = { alg: auth.algorithm ?? 'RS256', kid: auth.keyId, typ: 'JWT' };
  const payload = {
    iss: auth.issuer,
    sub: auth.subject ?? auth.issuer,
    aud: auth.audience,
    iat: now,
    exp,
    jti: crypto.randomUUID(),
    ...(auth.claims ?? {}),
  };

  const enc = (o: unknown) =>
    Buffer.from(JSON.stringify(o)).toString('base64url');

  const signingInput = `${enc(header)}.${enc(payload)}`;
  const signer = createSign(auth.algorithm === 'ES256' ? 'SHA256' : 'RSA-SHA256');
  signer.update(signingInput);
  const sig = signer.sign(auth.privateKey).toString('base64url');
  headers.set('authorization', `Bearer ${signingInput}.${sig}`);
}
