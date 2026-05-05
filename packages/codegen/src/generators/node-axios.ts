import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders, jsString } from '../util.js';

export const nodeAxios: Generator = {
  id: 'node-axios',
  label: 'Node.js (axios)',
  language: 'javascript',
  generate(req) {
    const headers = Object.fromEntries(effectiveHeaders(req).map((h) => [h.key, h.value]));
    const data = bodyText(req.body);
    const config: Record<string, unknown> = {
      method: req.method,
      url: buildUrl(req),
      headers,
      ...(data ? { data } : {}),
    };
    return [
      `import axios from 'axios';`,
      ``,
      `const res = await axios(${JSON.stringify(config, null, 2)});`,
      `console.log(res.status, res.data);`,
    ].join('\n');
  },
};
