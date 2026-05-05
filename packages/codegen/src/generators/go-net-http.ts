import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders } from '../util.js';

export const goNetHttp: Generator = {
  id: 'go-net-http',
  label: 'Go (net/http)',
  language: 'go',
  generate(req) {
    const data = bodyText(req.body);
    const lines = [
      `package main`,
      ``,
      `import (`,
      `  "fmt"`,
      `  "io"`,
      `  "net/http"`,
      data ? `  "strings"` : ``,
      `)`,
      ``,
      `func main() {`,
    ].filter(Boolean);
    if (data) {
      lines.push(`  body := strings.NewReader(\`${data.replace(/`/g, '`+"`"+`')}\`)`);
      lines.push(`  req, _ := http.NewRequest("${req.method}", "${buildUrl(req)}", body)`);
    } else {
      lines.push(`  req, _ := http.NewRequest("${req.method}", "${buildUrl(req)}", nil)`);
    }
    for (const h of effectiveHeaders(req)) {
      lines.push(`  req.Header.Set(${JSON.stringify(h.key)}, ${JSON.stringify(h.value)})`);
    }
    lines.push(`  res, err := http.DefaultClient.Do(req)`);
    lines.push(`  if err != nil { panic(err) }`);
    lines.push(`  defer res.Body.Close()`);
    lines.push(`  b, _ := io.ReadAll(res.Body)`);
    lines.push(`  fmt.Println(res.Status, string(b))`);
    lines.push(`}`);
    return lines.join('\n');
  },
};
