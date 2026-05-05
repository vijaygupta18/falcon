'use server';

import { db } from '@falcon/db';
import { revalidatePath } from 'next/cache';
import { randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { getActiveWorkspace, requireUser } from '@/lib/workspace';
import { env } from '@/lib/env';

type Role = 'OWNER' | 'ADMIN' | 'EDITOR' | 'VIEWER';

export async function renameWorkspace(name: string) {
  const { workspace } = await getActiveWorkspace();
  await assertRole(workspace.id, ['OWNER', 'ADMIN']);
  await db.workspace.update({ where: { id: workspace.id }, data: { name } });
  revalidatePath('/app');
}

export async function setWorkspaceVisibility(visibility: 'PRIVATE' | 'TEAM' | 'PUBLIC') {
  const { workspace } = await getActiveWorkspace();
  await assertRole(workspace.id, ['OWNER', 'ADMIN']);
  await db.workspace.update({ where: { id: workspace.id }, data: { visibility } });
  revalidatePath('/app');
}

export async function setMemberRole(userId: string, role: Role) {
  const { workspace } = await getActiveWorkspace();
  await assertRole(workspace.id, ['OWNER']);
  await db.workspaceMember.updateMany({
    where: { workspaceId: workspace.id, userId },
    data: { role },
  });
  revalidatePath('/app/settings');
}

export async function removeMember(userId: string) {
  const { workspace } = await getActiveWorkspace();
  await assertRole(workspace.id, ['OWNER']);
  await db.workspaceMember.deleteMany({ where: { workspaceId: workspace.id, userId } });
  revalidatePath('/app/settings');
}

export async function inviteMember(email: string, role: Role) {
  const me = await requireUser();
  const { workspace } = await getActiveWorkspace();
  await assertRole(workspace.id, ['OWNER', 'ADMIN']);
  const ws = await db.workspace.findUnique({ where: { id: workspace.id }, include: { org: true } });
  if (!ws) throw new Error('Workspace not found');

  // If user already exists with this email, add them directly.
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    await db.orgMember.upsert({
      where: { orgId_userId: { orgId: ws.orgId, userId: existing.id } },
      update: {},
      create: { orgId: ws.orgId, userId: existing.id, role },
    });
    await db.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId: ws.id, userId: existing.id } },
      update: { role },
      create: { workspaceId: ws.id, userId: existing.id, role },
    });
    revalidatePath('/app/settings');
    return;
  }

  const token = randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.invitation.create({
    data: { orgId: ws.orgId, workspaceId: ws.id, email, role, token, expiresAt },
  });

  // Best-effort send via Mailhog SMTP in dev.
  try {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: false,
    });
    const inviteUrl = `${env.AUTH_URL ?? 'http://localhost:3000'}/invite/${token}`;
    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to: email,
      subject: `${me.name ?? me.email} invited you to ${ws.name} on Falcon`,
      text: `Click here to accept: ${inviteUrl}`,
      html: `<p>You've been invited to <b>${ws.name}</b> on Falcon as ${role}.</p><p><a href="${inviteUrl}">Accept invitation</a></p>`,
    });
  } catch {
    // Mailhog might not be running; the invite still exists in DB.
  }

  revalidatePath('/app/settings');
}

export async function cancelInvitation(id: string) {
  const { workspace } = await getActiveWorkspace();
  await assertRole(workspace.id, ['OWNER', 'ADMIN']);
  await db.invitation.deleteMany({ where: { id, workspaceId: workspace.id } });
  revalidatePath('/app/settings');
}

export async function acceptInvitation(token: string) {
  const me = await requireUser();
  const inv = await db.invitation.findUnique({ where: { token } });
  if (!inv || inv.acceptedAt || inv.expiresAt < new Date()) {
    throw new Error('Invalid or expired invitation');
  }
  await db.orgMember.upsert({
    where: { orgId_userId: { orgId: inv.orgId, userId: me.id } },
    update: {},
    create: { orgId: inv.orgId, userId: me.id, role: inv.role },
  });
  if (inv.workspaceId) {
    await db.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId: inv.workspaceId, userId: me.id } },
      update: { role: inv.role },
      create: { workspaceId: inv.workspaceId, userId: me.id, role: inv.role },
    });
  }
  await db.invitation.update({ where: { id: inv.id }, data: { acceptedAt: new Date() } });
}

async function assertRole(workspaceId: string, allowed: Role[]) {
  const me = await requireUser();
  const member = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: me.id } },
  });
  if (!member || !allowed.includes(member.role as Role)) {
    throw new Error(`Forbidden: requires ${allowed.join(' or ')}`);
  }
}
