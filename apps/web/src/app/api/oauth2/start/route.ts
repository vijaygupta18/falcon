import { NextResponse } from 'next/server';
import { db } from '@falcon/db';
import { auth } from '@falcon/auth';
import { randomBytes, createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';

/**
 * GET /api/oauth2/start?authUrl=...&clientId=...&scope=...&redirectUri=...&tokenUrl=...
 * Saves config in a state cookie, redirects user to the IdP's auth URL.
 * The callback at /api/oauth2/callback exchanges code for tokens.
 */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const authUrl = url.searchParams.get('authUrl');
  const clientId = url.searchParams.get('clientId');
  const tokenUrl = url.searchParams.get('tokenUrl') ?? '';
  const scope = url.searchParams.get('scope') ?? '';
  const redirectUri =
    url.searchParams.get('redirectUri') ??
    `${env.AUTH_URL ?? 'http://localhost:3000'}/api/oauth2/callback`;
  if (!authUrl || !clientId) {
    return NextResponse.json({ error: 'authUrl and clientId required' }, { status: 400 });
  }

  const state = randomBytes(16).toString('hex');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');

  const jar = await cookies();
  jar.set(
    `falcon-oauth-${state}`,
    JSON.stringify({ tokenUrl, clientId, redirectUri, verifier, scope, userId: session.user.id }),
    { httpOnly: true, sameSite: 'lax', maxAge: 600, path: '/' },
  );

  const redirect = new URL(authUrl);
  redirect.searchParams.set('response_type', 'code');
  redirect.searchParams.set('client_id', clientId);
  redirect.searchParams.set('redirect_uri', redirectUri);
  if (scope) redirect.searchParams.set('scope', scope);
  redirect.searchParams.set('state', state);
  redirect.searchParams.set('code_challenge', challenge);
  redirect.searchParams.set('code_challenge_method', 'S256');

  return NextResponse.redirect(redirect.toString());
}
