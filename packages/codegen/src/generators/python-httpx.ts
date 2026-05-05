import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders, pyString } from '../util.js';

export const pythonHttpx: Generator = {
  id: 'python-httpx',
  label: 'Python (httpx)',
  language: 'python',
  generate(req) {
    const headers = effectiveHeaders(req);
    const headersDict = `{${headers.map((h) => `${pyString(h.key)}: ${pyString(h.value)}`).join(', ')}}`;
    const data = bodyText(req.body);
    const lines = [`import httpx`, ``];
    lines.push(`with httpx.Client() as client:`);
    lines.push(
      `    r = client.request(${pyString(req.method)}, ${pyString(buildUrl(req))}, headers=${headersDict}${data ? `, content=${pyString(data)}` : ''})`,
    );
    lines.push(`    print(r.status_code, r.text)`);
    return lines.join('\n');
  },
};
