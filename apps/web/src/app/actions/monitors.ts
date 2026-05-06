'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace } from '@/lib/workspace';

export async function createMonitor(input: {
  collectionId: string;
  environmentId?: string;
  cron: string;
  alertEmail?: string;
}) {
  const { workspace } = await getActiveWorkspace();
  const m = await db.monitor.create({
    data: {
      workspaceId: workspace.id,
      collectionId: input.collectionId,
      environmentId: input.environmentId,
      cron: input.cron,
      regions: [],
      alerts: input.alertEmail ? { email: input.alertEmail } : {},
      status: 'ACTIVE',
    },
  });
  revalidatePath('/app/monitors');
  return m;
}

export async function setMonitorStatus(id: string, status: 'ACTIVE' | 'PAUSED') {
  const { workspace } = await getActiveWorkspace();
  await db.monitor.updateMany({
    where: { id, workspaceId: workspace.id },
    data: { status },
  });
  revalidatePath('/app/monitors');
}

export async function deleteMonitor(id: string) {
  const { workspace } = await getActiveWorkspace();
  await db.monitor.deleteMany({ where: { id, workspaceId: workspace.id } });
  revalidatePath('/app/monitors');
}
