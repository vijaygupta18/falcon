import { redirect } from 'next/navigation';
import { auth } from '@falcon/auth';
import { acceptInvitation } from '@/app/actions/workspace-admin';

export default async function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const session = await auth();
  if (!session?.user) {
    const next = `/invite/${token}`;
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  let error: string | null = null;
  try {
    await acceptInvitation(token);
  } catch (e) {
    error = (e as Error).message;
  }

  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="w-full max-w-sm rounded-xl border bg-card p-8 text-center shadow-sm">
        <h1 className="text-lg font-semibold">
          {error ? 'Invitation invalid' : 'Welcome aboard'}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error ?? 'Your invitation was accepted.'}
        </p>
        <a
          href="/app"
          className="mt-6 inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Go to workspace
        </a>
      </div>
    </main>
  );
}
