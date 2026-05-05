import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders } from '../util.js';

export const swiftUrlSession: Generator = {
  id: 'swift-urlsession',
  label: 'Swift (URLSession)',
  language: 'swift',
  generate(req) {
    const data = bodyText(req.body);
    const lines = [
      `import Foundation`,
      ``,
      `var req = URLRequest(url: URL(string: ${JSON.stringify(buildUrl(req))})!)`,
      `req.httpMethod = ${JSON.stringify(req.method)}`,
    ];
    for (const h of effectiveHeaders(req)) {
      lines.push(`req.addValue(${JSON.stringify(h.value)}, forHTTPHeaderField: ${JSON.stringify(h.key)})`);
    }
    if (data) {
      lines.push(`req.httpBody = ${JSON.stringify(data)}.data(using: .utf8)`);
    }
    lines.push(`let (data, res) = try await URLSession.shared.data(for: req)`);
    lines.push(`print((res as? HTTPURLResponse)?.statusCode ?? 0, String(data: data, encoding: .utf8) ?? "")`);
    return lines.join('\n');
  },
};
