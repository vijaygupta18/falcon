'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace } from '@/lib/workspace';

export async function saveAsExample(input: {
  requestId: string;
  name: string;
  request: any;
  response: any;
}) {
  const { workspace } = await getActiveWorkspace();
  const r = await db.request.findFirst({
    where: { id: input.requestId, collection: { workspaceId: workspace.id } },
  });
  if (!r) throw new Error('Request not found');
  const ex = await db.example.create({
    data: {
      requestId: r.id,
      name: input.name,
      requestSnapshot: input.request,
      responseSnapshot: input.response,
    },
  });
  revalidatePath('/app');
  return ex;
}

export async function listExamples(requestId: string) {
  const { workspace } = await getActiveWorkspace();
  return db.example.findMany({
    where: { requestId, request: { collection: { workspaceId: workspace.id } } },
    orderBy: { createdAt: 'desc' },
  });
}
