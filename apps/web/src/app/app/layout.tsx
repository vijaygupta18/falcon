import { auth } from '@falcon/auth';
import { redirect } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { CommandPalette } from '@/components/command-palette';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  return (
    <AppShell user={session.user}>
      <CommandPalette />
      {children}
    </AppShell>
  );
}
