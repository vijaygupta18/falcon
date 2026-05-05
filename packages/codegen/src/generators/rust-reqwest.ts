import type { Generator } from '../index.js';
import { buildUrl, bodyText, effectiveHeaders } from '../util.js';

export const rustReqwest: Generator = {
  id: 'rust-reqwest',
  label: 'Rust (reqwest)',
  language: 'rust',
  generate(req) {
    const data = bodyText(req.body);
    const lines = [
      `use reqwest::Client;`,
      `use reqwest::header::{HeaderMap, HeaderName, HeaderValue};`,
      ``,
      `#[tokio::main]`,
      `async fn main() -> Result<(), Box<dyn std::error::Error>> {`,
      `    let client = Client::new();`,
      `    let mut headers = HeaderMap::new();`,
    ];
    for (const h of effectiveHeaders(req)) {
      lines.push(
        `    headers.insert(HeaderName::from_static(${JSON.stringify(h.key.toLowerCase())}), HeaderValue::from_static(${JSON.stringify(h.value)}));`,
      );
    }
    const builder = [`client.request(reqwest::Method::${req.method}, ${JSON.stringify(buildUrl(req))})`, `.headers(headers)`];
    if (data) builder.push(`.body(${JSON.stringify(data)})`);
    lines.push(`    let res = ${builder.join('.')}.send().await?;`);
    lines.push(`    println!("{} {}", res.status(), res.text().await?);`);
    lines.push(`    Ok(())`);
    lines.push(`}`);
    return lines.join('\n');
  },
};
