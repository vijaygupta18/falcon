import Link from 'next/link';
import { auth } from '@falcon/auth';
import { redirect } from 'next/navigation';

export default async function HomePage() {
  const session = await auth();
  if (session?.user) redirect('/app');

  return (
    <main className="relative isolate min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(70,130,255,0.15),transparent_60%)]" />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <div className="size-7 rounded bg-primary" />
          <span>Falcon</span>
        </div>
        <nav className="flex items-center gap-4 text-sm text-muted-foreground">
          <Link href="/login" className="hover:text-foreground">
            Sign in
          </Link>
        </nav>
      </header>

      <section className="mx-auto max-w-3xl px-6 py-24 text-center">
        <h1 className="text-balance text-5xl font-semibold tracking-tight md:text-6xl">
          The API workbench Postman should have stayed.
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-balance text-base text-muted-foreground">
          Workspaces, collections, environments, scripts, mocks, monitors, perf testing, real-time
          collab. No forced cloud, no hostage-takings, no per-seat tax to share a folder.
        </p>
        <div className="mt-10 flex items-center justify-center gap-3">
          <Link
            href="/login"
            className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            Get started
          </Link>
          <a
            href="https://github.com"
            className="inline-flex h-11 items-center justify-center rounded-md border px-6 text-sm font-medium transition hover:bg-muted"
          >
            Source
          </a>
        </div>
      </section>
    </main>
  );
}
