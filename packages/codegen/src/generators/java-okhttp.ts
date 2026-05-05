import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders } from '../util.js';

export const javaOkHttp: Generator = {
  id: 'java-okhttp',
  label: 'Java (OkHttp)',
  language: 'java',
  generate(req) {
    const data = bodyText(req.body);
    const lines = [
      `import okhttp3.*;`,
      ``,
      `OkHttpClient client = new OkHttpClient();`,
      `Request.Builder b = new Request.Builder().url(${JSON.stringify(buildUrl(req))});`,
    ];
    for (const h of effectiveHeaders(req)) {
      lines.push(`b.addHeader(${JSON.stringify(h.key)}, ${JSON.stringify(h.value)});`);
    }
    if (data) {
      lines.push(`MediaType mt = MediaType.parse("application/json");`);
      lines.push(`RequestBody body = RequestBody.create(${JSON.stringify(data)}, mt);`);
      lines.push(`b.method(${JSON.stringify(req.method)}, body);`);
    } else {
      lines.push(`b.method(${JSON.stringify(req.method)}, null);`);
    }
    lines.push(`Response res = client.newCall(b.build()).execute();`);
    lines.push(`System.out.println(res.code() + " " + res.body().string());`);
    return lines.join('\n');
  },
};
