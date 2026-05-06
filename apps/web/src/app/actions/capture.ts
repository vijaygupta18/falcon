'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace, requireUser } from '@/lib/workspace';

export async function startCapture(mode: 'PROXY' | 'INTERCEPTOR') {
  const me = await requireUser();
  const { workspace } = await getActiveWorkspace();
  const s = await db.captureSession.create({
    data: { userId: me.id, workspaceId: workspace.id, mode, status: 'ACTIVE' },
  });
  revalidatePath('/app/capture');
  return s;
}

export async function pauseCapture(id: string, mode: 'pause' | 'resume' = 'pause') {
  const me = await requireUser();
  await db.captureSession.updateMany({
    where: { id, userId: me.id },
    data: { status: mode === 'pause' ? 'PAUSED' : 'ACTIVE' },
  });
  revalidatePath('/app/capture');
}

export async function stopCapture(id: string) {
  const me = await requireUser();
  await db.captureSession.updateMany({
    where: { id, userId: me.id },
    data: { status: 'STOPPED', stoppedAt: new Date() },
  });
  revalidatePath('/app/capture');
}

/** Endpoint target for the Chrome extension to push captured requests to. */
export async function captureRequest(input: {
  sessionId: string;
  request: any;
  response?: any;
}) {
  const me = await requireUser();
  const session = await db.captureSession.findFirst({
    where: { id: input.sessionId, userId: me.id, status: 'ACTIVE' },
  });
  if (!session) return;
  await db.capturedRequest.create({
    data: {
      sessionId: session.id,
      request: input.request,
      response: input.response ?? null,
    },
  });
}
