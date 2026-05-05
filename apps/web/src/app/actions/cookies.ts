'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace } from '@/lib/workspace';

export interface PersistedCookie {
  name: string;
  value: string;
  path?: string;
  domain?: string;
  expires?: string;
  flags?: string[];
}

export async function listCookieJars() {
  const { workspace } = await getActiveWorkspace();
  return db.cookieJar.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { domain: 'asc' },
  });
}

export async function setCookies(domain: string, cookies: PersistedCookie[]) {
  const { workspace } = await getActiveWorkspace();
  await db.cookieJar.upsert({
    where: { workspaceId_domain: { workspaceId: workspace.id, domain } },
    update: { cookies },
    create: { workspaceId: workspace.id, domain, cookies },
  });
  revalidatePath('/app/cookies');
}

export async function clearCookieJar(id: string) {
  const { workspace } = await getActiveWorkspace();
  await db.cookieJar.deleteMany({ where: { id, workspaceId: workspace.id } });
  revalidatePath('/app/cookies');
}

/** Called from the send action after every response. Persists Set-Cookie. */
export async function persistResponseCookies(
  workspaceId: string,
  url: string,
  setCookieHeaders: string[],
) {
  if (setCookieHeaders.length === 0) return;
  let domain: string;
  try {
    domain = new URL(url).hostname;
  } catch {
    return;
  }
  const parsed: PersistedCookie[] = setCookieHeaders.flatMap((h) => parseSetCookie(h, domain));
  if (parsed.length === 0) return;

  const existing = await db.cookieJar.findUnique({
    where: { workspaceId_domain: { workspaceId, domain } },
  });
  const merged = new Map<string, PersistedCookie>();
  for (const c of (existing?.cookies as PersistedCookie[] | undefined) ?? []) {
    merged.set(c.name, c);
  }
  for (const c of parsed) merged.set(c.name, c);
  await db.cookieJar.upsert({
    where: { workspaceId_domain: { workspaceId, domain } },
    update: { cookies: [...merged.values()] },
    create: { workspaceId, domain, cookies: [...merged.values()] },
  });
}

/** Called before every send: returns an existing Cookie header value or null. */
export async function buildCookieHeader(
  workspaceId: string,
  url: string,
): Promise<string | null> {
  let domain: string;
  let pathname: string;
  try {
    const u = new URL(url);
    domain = u.hostname;
    pathname = u.pathname;
  } catch {
    return null;
  }
  const jar = await db.cookieJar.findUnique({
    where: { workspaceId_domain: { workspaceId, domain } },
  });
  if (!jar) return null;
  const cookies = (jar.cookies as PersistedCookie[]) ?? [];
  const now = Date.now();
  const eligible = cookies.filter((c) => {
    if (c.expires && new Date(c.expires).getTime() < now) return false;
    if (c.path && !pathname.startsWith(c.path)) return false;
    return true;
  });
  if (eligible.length === 0) return null;
  return eligible.map((c) => `${c.name}=${c.value}`).join('; ');
}

function parseSetCookie(header: string, fallbackDomain: string): PersistedCookie[] {
  const parts = header.split(/,(?=\s*[A-Za-z0-9_-]+=)/);
  const out: PersistedCookie[] = [];
  for (const p of parts) {
    const segs = p.split(';').map((s) => s.trim());
    const first = segs.shift() ?? '';
    const eq = first.indexOf('=');
    if (eq < 0) continue;
    const c: PersistedCookie = {
      name: first.slice(0, eq),
      value: first.slice(eq + 1),
      domain: fallbackDomain,
      flags: [],
    };
    for (const s of segs) {
      const lower = s.toLowerCase();
      if (lower.startsWith('path=')) c.path = s.slice(5);
      else if (lower.startsWith('expires=')) c.expires = s.slice(8);
      else if (lower.startsWith('domain=')) c.domain = s.slice(7);
      else c.flags!.push(s);
    }
    out.push(c);
  }
  return out;
}
