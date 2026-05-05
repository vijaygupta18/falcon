import { db } from '@falcon/db';
import { getActiveWorkspace } from '@/lib/workspace';
import { SettingsView } from './view';
import { listApiKeys } from '@/app/actions/api-keys';

export default async function SettingsPage() {
  const { workspace } = await getActiveWorkspace();
  const [ws, apiKeys] = await Promise.all([
    db.workspace.findUnique({
      where: { id: workspace.id },
      include: {
        org: true,
        members: { include: { user: true } },
        invitations: { where: { acceptedAt: null }, orderBy: { createdAt: 'desc' } },
      },
    }),
    listApiKeys(),
  ]);
  if (!ws) throw new Error('Workspace not found');
  return (
    <SettingsView
      workspace={{
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        visibility: ws.visibility,
        orgName: ws.org.name,
        members: ws.members.map((m) => ({
          id: m.id,
          userId: m.userId,
          name: m.user.name ?? m.user.email ?? 'Unknown',
          email: m.user.email ?? '',
          image: m.user.image,
          role: m.role,
        })),
        invitations: ws.invitations.map((i) => ({
          id: i.id,
          email: i.email,
          role: i.role,
          createdAt: i.createdAt.toISOString(),
        })),
      }}
      apiKeys={apiKeys}
    />
  );
}
