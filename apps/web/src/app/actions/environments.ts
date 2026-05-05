'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { getActiveWorkspace } from '@/lib/workspace';

export async function listEnvironments() {
  const { workspace } = await getActiveWorkspace();
  const envs = await db.environment.findMany({
    where: { workspaceId: workspace.id },
    orderBy: { createdAt: 'asc' },
  });
  const globals = await db.globals.findUnique({ where: { workspaceId: workspace.id } });
  return { envs, globals };
}

export async function createEnvironment(name: string) {
  const { workspace } = await getActiveWorkspace();
  const e = await db.environment.create({
    data: { workspaceId: workspace.id, name, vars: {} },
  });
  revalidatePath('/app');
  return e;
}

export async function setEnvironmentVars(id: string, vars: Record<string, string>) {
  const { workspace } = await getActiveWorkspace();
  await db.environment.updateMany({
    where: { id, workspaceId: workspace.id },
    data: { vars },
  });
  revalidatePath('/app');
}

export async function setGlobalVars(vars: Record<string, string>) {
  const { workspace } = await getActiveWorkspace();
  await db.globals.upsert({
    where: { workspaceId: workspace.id },
    update: { vars },
    create: { workspaceId: workspace.id, vars },
  });
  revalidatePath('/app');
}

export async function activateEnvironment(id: string | null) {
  const { workspace } = await getActiveWorkspace();
  await db.environment.updateMany({
    where: { workspaceId: workspace.id },
    data: { isActive: false },
  });
  if (id) {
    await db.environment.updateMany({
      where: { id, workspaceId: workspace.id },
      data: { isActive: true },
    });
  }
  revalidatePath('/app');
}

export async function deleteEnvironment(id: string) {
  const { workspace } = await getActiveWorkspace();
  await db.environment.deleteMany({ where: { id, workspaceId: workspace.id } });
  revalidatePath('/app');
}

export async function renameEnvironment(id: string, name: string) {
  const { workspace } = await getActiveWorkspace();
  await db.environment.updateMany({
    where: { id, workspaceId: workspace.id },
    data: { name },
  });
  revalidatePath('/app');
}
