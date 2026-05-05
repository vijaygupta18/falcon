'use client';

import { useState, useTransition } from 'react';
import { Trash2, Mail, Shield, Globe, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  inviteMember,
  removeMember,
  setMemberRole,
  setWorkspaceVisibility,
  renameWorkspace,
  cancelInvitation,
} from '@/app/actions/workspace-admin';
import { ApiKeysSection } from '@/components/settings/api-keys';

const ROLES = ['OWNER', 'ADMIN', 'EDITOR', 'VIEWER'] as const;

interface Member {
  id: string;
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: string;
}
interface Invitation {
  id: string;
  email: string;
  role: string;
  createdAt: string;
}

export function SettingsView({
  workspace,
  apiKeys,
}: {
  workspace: {
    id: string;
    name: string;
    slug: string;
    visibility: string;
    orgName: string;
    members: Member[];
    invitations: Invitation[];
  };
  apiKeys: Array<{ id: string; name: string; lastUsedAt: string | null; createdAt: string }>;
}) {
  const router = useRouter();
  const [name, setName] = useState(workspace.name);
  const [visibility, setVisibility] = useState(workspace.visibility);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<typeof ROLES[number]>('EDITOR');
  const [, start] = useTransition();

  return (
    <div className="grid h-full overflow-auto">
      <div className="mx-auto w-full max-w-3xl space-y-8 p-8">
        <div>
          <h1 className="text-xl font-semibold">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Workspace under {workspace.orgName}.
          </p>
        </div>

        <Card title="Workspace" icon={<Globe className="size-4" />}>
          <Field label="Name">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => {
                if (name !== workspace.name) start(async () => {
                  await renameWorkspace(name);
                  router.refresh();
                });
              }}
              className="h-9 w-full rounded-md border bg-muted/30 px-3 text-sm outline-none focus:border-primary"
            />
          </Field>
          <Field label="Slug">
            <code className="block rounded bg-muted px-2 py-1.5 text-xs">{workspace.slug}</code>
          </Field>
          <Field label="Visibility">
            <select
              value={visibility}
              onChange={(e) => {
                const v = e.target.value;
                setVisibility(v);
                start(async () => {
                  await setWorkspaceVisibility(v as any);
                  router.refresh();
                });
              }}
              className="h-9 w-full rounded-md border bg-muted/30 px-3 text-sm outline-none focus:border-primary"
            >
              <option value="PRIVATE">Private — only members</option>
              <option value="TEAM">Team — anyone in the org</option>
              <option value="PUBLIC">Public — read-only</option>
            </select>
          </Field>
        </Card>

        <Card title="Members" icon={<Users className="size-4" />}>
          <ul className="divide-y text-sm">
            {workspace.members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <div className="grid size-8 place-items-center overflow-hidden rounded-full border bg-muted text-[10px] font-medium">
                  {m.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.image} alt="" className="size-full object-cover" />
                  ) : (
                    initials(m.name)
                  )}
                </div>
                <div className="flex-1">
                  <div className="font-medium">{m.name}</div>
                  <div className="text-xs text-muted-foreground">{m.email}</div>
                </div>
                <select
                  value={m.role}
                  onChange={(e) =>
                    start(async () => {
                      await setMemberRole(m.userId, e.target.value as any);
                      router.refresh();
                    })
                  }
                  className="h-8 rounded border bg-transparent px-2 text-xs outline-none"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (workspace.members.length === 1) {
                      window.alert('At least one member is required.');
                      return;
                    }
                    if (window.confirm(`Remove ${m.name} from this workspace?`)) {
                      await removeMember(m.userId);
                      router.refresh();
                    }
                  }}
                  className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                  aria-label="Remove"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Invitations" icon={<Mail className="size-4" />}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!inviteEmail.trim()) return;
              start(async () => {
                await inviteMember(inviteEmail.trim(), inviteRole);
                setInviteEmail('');
                router.refresh();
              });
            }}
            className="flex gap-2"
          >
            <input
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="email@example.com"
              type="email"
              className="h-9 flex-1 rounded-md border bg-muted/30 px-3 text-sm outline-none focus:border-primary"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as typeof ROLES[number])}
              className="h-9 rounded-md border bg-muted/30 px-2 text-sm outline-none"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Invite
            </button>
          </form>
          {workspace.invitations.length > 0 && (
            <ul className="mt-4 divide-y text-sm">
              {workspace.invitations.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-2">
                  <Shield className="size-4 text-muted-foreground" />
                  <div className="flex-1">
                    <div>{i.email}</div>
                    <div className="text-xs text-muted-foreground">
                      {i.role} · invited {new Date(i.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (window.confirm(`Cancel invitation for ${i.email}?`)) {
                        await cancelInvitation(i.id);
                        router.refresh();
                      }
                    }}
                    className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Invited users see this workspace after accepting via email link (Mailhog at <a href="http://localhost:8025" className="underline">localhost:8025</a> for dev).
          </p>
        </Card>

        <ApiKeysSection keys={apiKeys} />
      </div>
    </div>
  );
}

function Card({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-6">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
        {icon}
        {title}
      </h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-[10px] uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
