import type { Generator } from '../index.js';
import { activeKVs, buildUrl, bodyText, effectiveHeaders, shellQuote } from '../util.js';

export const curl: Generator = {
  id: 'curl',
  label: 'cURL',
  language: 'shell',
  generate(req) {
    const lines: string[] = [];
    lines.push(`curl -X ${req.method} ${shellQuote(buildUrl(req))}`);
    for (const h of effectiveHeaders(req)) {
      lines.push(`  -H ${shellQuote(`${h.key}: ${h.value}`)}`);
    }
    if (req.body?.kind === 'FORM_DATA') {
      for (const p of activeKVs(req.body.parts)) {
        if ((p as any).kind === 'file' && (p as any).fileKey) {
          lines.push(`  -F ${shellQuote(`${p.key}=@${(p as any).fileKey}`)}`);
        } else {
          lines.push(`  -F ${shellQuote(`${p.key}=${p.value}`)}`);
        }
      }
    } else if (req.body?.kind === 'BINARY') {
      lines.push(`  --data-binary ${shellQuote(`@${req.body.fileKey}`)}`);
    } else {
      const data = bodyText(req.body);
      if (data) lines.push(`  --data-raw ${shellQuote(data)}`);
    }
    return lines.join(' \\\n');
  },
};
