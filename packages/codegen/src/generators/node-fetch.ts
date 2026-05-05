import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders, jsString } from '../util.js';

export const nodeFetch: Generator = {
  id: 'node-fetch',
  label: 'Node.js (fetch)',
  language: 'javascript',
  generate(req) {
    const headers = Object.fromEntries(effectiveHeaders(req).map((h) => [h.key, h.value]));
    const data = bodyText(req.body);
    const init: Record<string, unknown> = {
      method: req.method,
      headers,
      ...(data ? { body: data } : {}),
    };
    return [
      `const res = await fetch(${jsString(buildUrl(req))}, ${JSON.stringify(init, null, 2)});`,
      `const data = await res.text();`,
      `console.log(res.status, data);`,
    ].join('\n');
  },
};
