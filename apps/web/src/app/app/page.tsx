export default function AppHome() {
  return (
    <div className="grid h-full place-items-center">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome to Falcon</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Pick a workspace from the sidebar, or create your first request with{' '}
          <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">⌘ K</kbd>.
        </p>
      </div>
    </div>
  );
}
