import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders } from '../util.js';

export const kotlinOkHttp: Generator = {
  id: 'kotlin-okhttp',
  label: 'Kotlin (OkHttp)',
  language: 'kotlin',
  generate(req) {
    const data = bodyText(req.body);
    const lines = [
      `import okhttp3.*`,
      ``,
      `val client = OkHttpClient()`,
      `val builder = Request.Builder().url(${JSON.stringify(buildUrl(req))})`,
    ];
    for (const h of effectiveHeaders(req)) {
      lines.push(`builder.addHeader(${JSON.stringify(h.key)}, ${JSON.stringify(h.value)})`);
    }
    if (data) {
      lines.push(`val mt = "application/json".toMediaType()`);
      lines.push(`builder.method(${JSON.stringify(req.method)}, ${JSON.stringify(data)}.toRequestBody(mt))`);
    } else {
      lines.push(`builder.method(${JSON.stringify(req.method)}, null)`);
    }
    lines.push(`val res = client.newCall(builder.build()).execute()`);
    lines.push(`println("\${res.code} \${res.body?.string()}")`);
    return lines.join('\n');
  },
};
