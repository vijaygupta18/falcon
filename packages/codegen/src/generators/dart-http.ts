import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders } from '../util.js';

export const dartHttp: Generator = {
  id: 'dart-http',
  label: 'Dart (http)',
  language: 'dart',
  generate(req) {
    const data = bodyText(req.body);
    const headersMap = effectiveHeaders(req)
      .map((h) => `  ${JSON.stringify(h.key)}: ${JSON.stringify(h.value)},`)
      .join('\n');
    const lines = [
      `import 'package:http/http.dart' as http;`,
      ``,
      `void main() async {`,
      `  final r = await http.${req.method.toLowerCase()}(`,
      `    Uri.parse(${JSON.stringify(buildUrl(req))}),`,
      `    headers: {`,
      headersMap,
      `    },`,
    ];
    if (data) lines.push(`    body: ${JSON.stringify(data)},`);
    lines.push(`  );`);
    lines.push(`  print('\${r.statusCode} \${r.body}');`);
    lines.push(`}`);
    return lines.join('\n');
  },
};
