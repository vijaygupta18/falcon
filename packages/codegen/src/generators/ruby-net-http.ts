import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders } from '../util.js';

export const rubyNetHttp: Generator = {
  id: 'ruby-net-http',
  label: 'Ruby (Net::HTTP)',
  language: 'ruby',
  generate(req) {
    const data = bodyText(req.body);
    const klass =
      {
        GET: 'Get',
        POST: 'Post',
        PUT: 'Put',
        PATCH: 'Patch',
        DELETE: 'Delete',
        HEAD: 'Head',
        OPTIONS: 'Options',
      }[req.method] ?? 'Get';
    const lines = [
      `require 'net/http'`,
      `require 'uri'`,
      ``,
      `uri = URI(${JSON.stringify(buildUrl(req))})`,
      `req = Net::HTTP::${klass}.new(uri)`,
    ];
    for (const h of effectiveHeaders(req)) {
      lines.push(`req[${JSON.stringify(h.key)}] = ${JSON.stringify(h.value)}`);
    }
    if (data) lines.push(`req.body = ${JSON.stringify(data)}`);
    lines.push(`res = Net::HTTP.start(uri.hostname, uri.port, use_ssl: uri.scheme == 'https') { |http| http.request(req) }`);
    lines.push(`puts "#{res.code} #{res.body}"`);
    return lines.join('\n');
  },
};
