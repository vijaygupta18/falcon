import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders, pyString } from '../util.js';

export const pythonRequests: Generator = {
  id: 'python-requests',
  label: 'Python (requests)',
  language: 'python',
  generate(req) {
    const headers = effectiveHeaders(req);
    const headersDict = `{${headers.map((h) => `${pyString(h.key)}: ${pyString(h.value)}`).join(', ')}}`;
    const data = bodyText(req.body);
    const lines = [`import requests`, ``];
    lines.push(`url = ${pyString(buildUrl(req))}`);
    lines.push(`headers = ${headersDict}`);
    if (data) lines.push(`data = ${pyString(data)}`);
    lines.push(
      `r = requests.request(${pyString(req.method)}, url, headers=headers${data ? ', data=data' : ''})`,
    );
    lines.push(`print(r.status_code, r.text)`);
    return lines.join('\n');
  },
};
