import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders } from '../util.js';

export const powershell: Generator = {
  id: 'powershell',
  label: 'PowerShell',
  language: 'powershell',
  generate(req) {
    const data = bodyText(req.body);
    const headers = effectiveHeaders(req)
      .map((h) => `  ${JSON.stringify(h.key)} = ${JSON.stringify(h.value)}`)
      .join('\n');
    const lines = [
      `$headers = @{`,
      headers,
      `}`,
      ``,
      `$res = Invoke-WebRequest -Uri ${JSON.stringify(buildUrl(req))} -Method ${req.method} -Headers $headers${data ? ` -Body ${JSON.stringify(data)}` : ''}`,
      `$res.StatusCode`,
      `$res.Content`,
    ];
    return lines.join('\n');
  },
};
