import { signIn, auth } from '@falcon/auth';
import { redirect } from 'next/navigation';

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect('/app');

  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="w-full max-w-sm rounded-xl border bg-card p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2">
          <div className="size-7 rounded bg-primary" />
          <span className="text-lg font-semibold tracking-tight">Falcon</span>
        </div>
        <h1 className="text-xl font-semibold">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">Continue with Google to get started.</p>

        <form
          action={async () => {
            'use server';
            await signIn('google', { redirectTo: '/app' });
          }}
          className="mt-6"
        >
          <button
            type="submit"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border bg-background px-4 text-sm font-medium transition hover:bg-muted"
          >
            <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A10.99 10.99 0 0 0 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.07H2.18A10.99 10.99 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.83z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.07.56 4.21 1.65l3.16-3.16C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.83C6.71 7.31 9.14 5.38 12 5.38z"
                fill="#EA4335"
              />
            </svg>
            Continue with Google
          </button>
        </form>

        {process.env.NODE_ENV !== 'production' && (
          <a
            href="/api/dev-login"
            className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-md border border-dashed bg-background px-4 text-xs text-muted-foreground transition hover:bg-muted"
          >
            Dev: sign in as demo user
          </a>
        )}

        <p className="mt-6 text-center text-xs text-muted-foreground">
          By continuing you agree to the absence of dark patterns.
        </p>
      </div>
    </main>
  );
}
