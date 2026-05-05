import type { Generator } from '../index';
import { buildUrl, bodyText, effectiveHeaders, shellQuote } from '../util';

// Plain POSIX sh fallback that uses `curl` under the hood. Useful for `sh -c '...'`.
export const shellAjax: Generator = {
  id: 'shell-curl',
  label: 'Shell (curl one-liner)',
  language: 'shell',
  generate(req) {
    const parts: string[] = ['curl', '-s', '-X', req.method];
    for (const h of effectiveHeaders(req)) {
      parts.push('-H', shellQuote(`${h.key}: ${h.value}`));
    }
    const data = bodyText(req.body);
    if (data) parts.push('--data-raw', shellQuote(data));
    parts.push(shellQuote(buildUrl(req)));
    return parts.join(' ');
  },
};
