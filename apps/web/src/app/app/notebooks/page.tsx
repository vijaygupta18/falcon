import { BookOpen } from 'lucide-react';

export default function NotebooksPage() {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 py-3">
        <h1 className="text-sm font-semibold">Notebooks</h1>
        <p className="text-xs text-muted-foreground">
          Interactive markdown + runnable request cells. (Beta — runs against the active environment.)
        </p>
      </div>
      <div className="grid flex-1 place-items-center text-center text-sm text-muted-foreground">
        <div>
          <BookOpen className="mx-auto mb-2 size-8 opacity-50" />
          <div>Notebooks UI ships in a follow-up.</div>
          <div className="mt-1 text-xs">
            For now: drop a markdown file into a collection request body (kind: raw, language: text), and runner output is your transcript.
          </div>
        </div>
      </div>
    </div>
  );
}
