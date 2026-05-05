import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders } from '../util.js';

export const phpGuzzle: Generator = {
  id: 'php-guzzle',
  label: 'PHP (Guzzle)',
  language: 'php',
  generate(req) {
    const data = bodyText(req.body);
    const headers = effectiveHeaders(req)
      .map((h) => `    ${JSON.stringify(h.key)} => ${JSON.stringify(h.value)},`)
      .join('\n');
    const opts = [`'headers' => [\n${headers}\n  ]`];
    if (data) opts.push(`'body' => ${JSON.stringify(data)}`);
    return [
      `<?php`,
      `require 'vendor/autoload.php';`,
      `use GuzzleHttp\\Client;`,
      `$client = new Client();`,
      `$res = $client->request(${JSON.stringify(req.method)}, ${JSON.stringify(buildUrl(req))}, [`,
      `  ${opts.join(',\n  ')}`,
      `]);`,
      `echo $res->getStatusCode() . ' ' . $res->getBody();`,
    ].join('\n');
  },
};
