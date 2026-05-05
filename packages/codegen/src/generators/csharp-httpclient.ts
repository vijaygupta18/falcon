import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders } from '../util.js';

export const csharpHttpClient: Generator = {
  id: 'csharp-httpclient',
  label: 'C# (HttpClient)',
  language: 'csharp',
  generate(req) {
    const data = bodyText(req.body);
    const lines = [
      `using System.Net.Http;`,
      `using System.Net.Http.Headers;`,
      ``,
      `var client = new HttpClient();`,
      `var msg = new HttpRequestMessage(new HttpMethod(${JSON.stringify(req.method)}), ${JSON.stringify(buildUrl(req))});`,
    ];
    for (const h of effectiveHeaders(req)) {
      lines.push(`msg.Headers.TryAddWithoutValidation(${JSON.stringify(h.key)}, ${JSON.stringify(h.value)});`);
    }
    if (data) lines.push(`msg.Content = new StringContent(${JSON.stringify(data)});`);
    lines.push(`var res = await client.SendAsync(msg);`);
    lines.push(`Console.WriteLine((int)res.StatusCode + " " + await res.Content.ReadAsStringAsync());`);
    return lines.join('\n');
  },
};
