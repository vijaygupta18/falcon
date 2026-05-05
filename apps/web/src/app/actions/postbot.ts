'use server';

import { auth } from '@falcon/auth';
import { env } from '@/lib/env';

const SYSTEM = `You are Postbot, an assistant inside Falcon (a Postman-style API client).
You help users:
- Convert natural language to a request descriptor (method, url, headers, body, auth).
- Explain HTTP errors and likely fixes.
- Suggest test assertions in Falcon's pm.* dialect (pm.test, pm.expect, pm.response.json()).
- Generate pre-request scripts for auth flows, var setup, dynamic UUIDs, signatures.

Always respond with concise, actionable output. When generating a request, return a JSON code block:
\`\`\`json
{ "method": "POST", "url": "...", "headers": [{"key":"...","value":"..."}], "body": { "kind": "RAW", "language": "json", "text": "..." } }
\`\`\`
For tests, return a JS code block with pm.* calls.`;

export interface PostbotMessage {
  role: 'user' | 'assistant';
  content: string;
}

export async function askPostbot(messages: PostbotMessage[]): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Error('Not authenticated');
  if (!env.ANTHROPIC_API_KEY) {
    throw new Error(
      'AI is not configured. Set ANTHROPIC_API_KEY in .env to enable Postbot.',
    );
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: [
        {
          type: 'text',
          text: SYSTEM,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Anthropic API ${res.status}: ${txt.slice(0, 300)}`);
  }
  const json = (await res.json()) as { content: Array<{ type: string; text: string }> };
  return json.content
    .filter((c) => c.type === 'text')
    .map((c) => c.text)
    .join('\n');
}
