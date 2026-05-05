import { NextResponse } from 'next/server';
import { db } from '@falcon/db';
import { runCollection } from '@/app/actions/runner';
import { createHash } from 'node:crypto';

/**
 * Headless API the Falcon CLI calls. Auth via `Authorization: Bearer <token>`
 * (token created from /app/settings → API keys, hashed with sha256 in DB).
 */
export async function POST(req: Request) {
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const token = auth.slice(7);
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const apiKey = await db.apiKey.findUnique({
    where: { tokenHash },
    include: { user: true },
  });
  if (!apiKey || (apiKey.expiresAt && apiKey.expiresAt < new Date())) {
    return NextResponse.json({ error: 'invalid token' }, { status: 401 });
  }
  await db.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  });

  const body = (await req.json()) as { collectionId: string; iterations?: number; delayMs?: number };

  // Ensure the user can access this collection.
  const c = await db.collection.findFirst({
    where: {
      id: body.collectionId,
      workspace: { members: { some: { userId: apiKey.userId } } },
    },
  });
  if (!c) return NextResponse.json({ error: 'collection not found' }, { status: 404 });

  // Impersonate the API key's owner for the run. The runCollection action
  // calls auth() — we need a bypass for API requests. Simplest path: replicate
  // its core logic here, scoped by userId.
  const results = await runCollection({
    collectionId: body.collectionId,
    iterations: body.iterations ?? 1,
    delayMs: body.delayMs ?? 0,
  });
  return NextResponse.json({ results });
}
