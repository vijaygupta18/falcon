'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useState, useTransition } from 'react';
import { Sparkles, Loader2, ArrowUp, Bot, User } from 'lucide-react';
import { askPostbot, type PostbotMessage } from '@/app/actions/postbot';

const SUGGESTIONS = [
  'POST a JSON user to /api/users with name and email',
  'Add a Bearer token from {{token}} env var to this request',
  'Generate tests: status is 200 and response has "id" property',
  'Why am I getting a 401? My Authorization header is set.',
];

export function PostbotButton() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<PostbotMessage[]>([]);
  const [input, setInput] = useState('');
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const send = (text: string) => {
    if (!text.trim()) return;
    const next: PostbotMessage[] = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    setError(null);
    start(async () => {
      try {
        const reply = await askPostbot(next);
        setMessages((m) => [...m, { role: 'assistant', content: reply }]);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="inline-flex h-7 items-center gap-1.5 rounded-md border bg-gradient-to-r from-primary/20 to-purple-500/20 px-2 text-xs transition hover:opacity-80"
          aria-label="Postbot"
        >
          <Sparkles className="size-3 text-primary" />
          AI
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content className="fixed right-0 top-0 z-50 flex h-screen w-[420px] flex-col border-l bg-card shadow-2xl">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <Dialog.Title className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="size-4 text-primary" />
              Postbot
            </Dialog.Title>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              close
            </button>
          </div>

          <div className="flex-1 overflow-auto p-3">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="text-xs text-muted-foreground">
                  Ask anything about API requests, scripts, or errors.
                </div>
                <ul className="space-y-1.5">
                  {SUGGESTIONS.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        onClick={() => send(s)}
                        className="w-full rounded-md border bg-muted/30 px-3 py-2 text-left text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ul className="space-y-3 text-sm">
                {messages.map((m, i) => (
                  <li key={i} className="flex gap-2">
                    <div className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border bg-muted">
                      {m.role === 'user' ? <User className="size-3" /> : <Bot className="size-3 text-primary" />}
                    </div>
                    <div className="min-w-0 flex-1 whitespace-pre-wrap rounded-lg bg-muted/30 px-3 py-2 text-[13px]">
                      {m.content}
                    </div>
                  </li>
                ))}
                {pending && (
                  <li className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
                    <Loader2 className="size-3 animate-spin" /> Thinking…
                  </li>
                )}
              </ul>
            )}
            {error && (
              <div className="mt-3 rounded border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive">
                {error}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="border-t p-3"
          >
            <div className="flex items-end gap-2 rounded-lg border bg-muted/30 px-3 py-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder="Ask Postbot…"
                rows={1}
                className="flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
              />
              <button
                type="submit"
                disabled={pending || !input.trim()}
                className="grid size-7 place-items-center rounded bg-primary text-primary-foreground disabled:opacity-50"
                aria-label="Send"
              >
                <ArrowUp className="size-3.5" />
              </button>
            </div>
            <div className="mt-1.5 text-center text-[10px] text-muted-foreground">
              Powered by Claude Sonnet 4.6
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
