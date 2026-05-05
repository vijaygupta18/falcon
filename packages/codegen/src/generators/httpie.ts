import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders, shellQuote } from '../util.js';

export const httpie: Generator = {
  id: 'httpie',
  label: 'HTTPie',
  language: 'shell',
  generate(req) {
    const parts: string[] = ['http', req.method, shellQuote(buildUrl(req))];
    for (const h of effectiveHeaders(req)) {
      parts.push(shellQuote(`${h.key}:${h.value}`));
    }
    const data = bodyText(req.body);
    if (data) parts.push(`<<< ${shellQuote(data)}`);
    return parts.join(' ');
  },
};
