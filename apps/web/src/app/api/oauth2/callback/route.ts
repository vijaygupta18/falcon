import { NextResponse } from 'next/server';
import { auth } from '@falcon/auth';
import { db } from '@falcon/db';
import { cookies } from 'next/headers';

/**
 * Receives ?code=&state= from the IdP. Looks up the saved config, exchanges
 * the code for tokens, and stores them in the active environment as
 * AUTH_ACCESS_TOKEN / AUTH_REFRESH_TOKEN. Redirects back to the request editor.
 */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.redirect(new URL('/login', req.url));
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) {
    return NextResponse.json({ error: 'missing code or state' }, { status: 400 });
  }

  const jar = await cookies();
  const raw = jar.get(`falcon-oauth-${state}`)?.value;
  if (!raw) return NextResponse.json({ error: 'state mismatch or expired' }, { status: 400 });
  const cfg = JSON.parse(raw) as {
    tokenUrl: string;
    clientId: string;
    redirectUri: string;
    verifier: string;
    scope?: string;
    userId: string;
  };
  jar.delete(`falcon-oauth-${state}`);
  if (cfg.userId !== session.user.id) {
    return NextResponse.json({ error: 'user mismatch' }, { status: 403 });
  }

  const form = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: cfg.redirectUri,
    client_id: cfg.clientId,
    code_verifier: cfg.verifier,
  });
  const res = await fetch(cfg.tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  if (!res.ok) {
    const txt = await res.text();
    return NextResponse.redirect(new URL(`/app?oauth=fail&detail=${encodeURIComponent(txt.slice(0, 200))}`, req.url));
  }
  const tokens = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };

  const member = await db.workspaceMember.findFirst({
    where: { userId: session.user.id },
    orderBy: { workspace: { updatedAt: 'desc' } },
    include: { workspace: true },
  });
  if (member && tokens.access_token) {
    const env = await db.environment.findFirst({
      where: { workspaceId: member.workspace.id, isActive: true },
    });
    if (env) {
      const vars = (env.vars as Record<string, string>) ?? {};
      vars.AUTH_ACCESS_TOKEN = tokens.access_token;
      if (tokens.refresh_token) vars.AUTH_REFRESH_TOKEN = tokens.refresh_token;
      if (tokens.expires_in) {
        vars.AUTH_EXPIRES_AT = String(Math.floor(Date.now() / 1000) + tokens.expires_in);
      }
      await db.environment.update({ where: { id: env.id }, data: { vars } });
    }
  }

  return NextResponse.redirect(new URL('/app?oauth=ok', req.url));
}
