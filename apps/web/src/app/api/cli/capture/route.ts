import { NextResponse } from 'next/server';
import { db } from '@falcon/db';
import { createHash } from 'node:crypto';

export async function POST(req: Request) {
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const tokenHash = createHash('sha256').update(auth.slice(7)).digest('hex');
  const apiKey = await db.apiKey.findUnique({ where: { tokenHash } });
  if (!apiKey) return NextResponse.json({ error: 'invalid token' }, { status: 401 });
  const body = (await req.json()) as { sessionId: string; request: any; response?: any };
  const session = await db.captureSession.findFirst({
    where: { id: body.sessionId, userId: apiKey.userId, status: 'ACTIVE' },
  });
  if (!session) return NextResponse.json({ error: 'no active session' }, { status: 404 });
  await db.capturedRequest.create({
    data: {
      sessionId: session.id,
      request: body.request,
      response: body.response ?? null,
    },
  });
  return NextResponse.json({ ok: true });
}
