import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders, shellQuote } from '../util.js';

export const wget: Generator = {
  id: 'wget',
  label: 'Wget',
  language: 'shell',
  generate(req) {
    const lines: string[] = ['wget'];
    lines.push(`  --method=${req.method}`);
    for (const h of effectiveHeaders(req)) {
      lines.push(`  --header=${shellQuote(`${h.key}: ${h.value}`)}`);
    }
    const data = bodyText(req.body);
    if (data) lines.push(`  --body-data=${shellQuote(data)}`);
    lines.push(`  ${shellQuote(buildUrl(req))}`);
    return lines.join(' \\\n');
  },
};
