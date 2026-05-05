import type { RequestDescriptor } from '@falcon/types';

/**
 * Parse a `curl ...` one-liner into a Falcon RequestDescriptor.
 * Best-effort — handles the common flag forms: -X / --request, -H / --header,
 * -d / --data / --data-raw / --data-binary, --data-urlencode, -F / --form,
 * -u / --user, --compressed, -I / --head, --location, --insecure, --max-time,
 * --connect-timeout, escaped quotes and continuation lines.
 */
export function fromCurl(input: string): RequestDescriptor {
  const tokens = tokenize(input);
  if (tokens[0] !== 'curl') throw new Error('Input does not start with `curl`');

  let method: string | undefined;
  let url: string | undefined;
  const headers: { key: string; value: string; enabled: true }[] = [];
  const params: { key: string; value: string; enabled: true }[] = [];
  let bodyKind: 'NONE' | 'RAW' | 'URLENCODED' | 'FORM_DATA' | 'BINARY' = 'NONE';
  let bodyText = '';
  const formParts: { key: string; value: string; enabled: true; kind?: 'text' | 'file' }[] = [];
  let basicUser: string | undefined;
  let followRedirects = false;
  let sslVerify = true;
  let timeoutMs: number | undefined;
  let language: 'json' | 'xml' | 'text' = 'text';

  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i]!;
    if (t === '-X' || t === '--request') {
      method = tokens[++i];
    } else if (t === '-H' || t === '--header') {
      const v = tokens[++i] ?? '';
      const idx = v.indexOf(':');
      if (idx > 0) headers.push({ key: v.slice(0, idx).trim(), value: v.slice(idx + 1).trim(), enabled: true });
    } else if (t === '-d' || t === '--data' || t === '--data-raw' || t === '--data-binary') {
      const v = tokens[++i] ?? '';
      bodyKind = bodyKind === 'NONE' ? 'RAW' : bodyKind;
      bodyText += (bodyText ? '&' : '') + v;
    } else if (t === '--data-urlencode') {
      const v = tokens[++i] ?? '';
      bodyKind = 'URLENCODED';
      bodyText += (bodyText ? '&' : '') + encodeURIComponent(v);
    } else if (t === '-F' || t === '--form') {
      const v = tokens[++i] ?? '';
      const eq = v.indexOf('=');
      if (eq > 0) {
        const key = v.slice(0, eq);
        const val = v.slice(eq + 1);
        const isFile = val.startsWith('@');
        formParts.push({ key, value: isFile ? val.slice(1) : val, enabled: true, kind: isFile ? 'file' : 'text' });
      }
      bodyKind = 'FORM_DATA';
    } else if (t === '-u' || t === '--user') {
      basicUser = tokens[++i];
    } else if (t === '-L' || t === '--location') {
      followRedirects = true;
    } else if (t === '-k' || t === '--insecure') {
      sslVerify = false;
    } else if (t === '--max-time' || t === '--connect-timeout') {
      const n = Number(tokens[++i] ?? '0');
      if (Number.isFinite(n)) timeoutMs = Math.max(timeoutMs ?? 0, Math.round(n * 1000));
    } else if (t === '--compressed' || t === '--silent' || t === '-s' || t === '-I' || t === '--head' || t === '-v' || t === '--verbose') {
      // ignored / informational
    } else if (t.startsWith('-')) {
      // unknown flag — skip its value if it's not a recognised toggle
      if (tokens[i + 1] && !tokens[i + 1]!.startsWith('-')) i++;
    } else if (!url) {
      url = t;
    }
  }

  if (!url) throw new Error('No URL in curl');
  // Default method by body presence (matches curl's behaviour).
  if (!method) method = bodyText || formParts.length ? 'POST' : 'GET';

  // Pull query string into params.
  const qIdx = url.indexOf('?');
  if (qIdx >= 0) {
    const qs = url.slice(qIdx + 1);
    url = url.slice(0, qIdx);
    for (const seg of qs.split('&')) {
      if (!seg) continue;
      const [k, v = ''] = seg.split('=');
      params.push({ key: decodeURIComponent(k!), value: decodeURIComponent(v), enabled: true });
    }
  }

  // Detect language from body.
  if (bodyKind === 'RAW' && bodyText) {
    const trimmed = bodyText.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) language = 'json';
    else if (trimmed.startsWith('<')) language = 'xml';
  }

  const body =
    bodyKind === 'NONE'
      ? ({ kind: 'NONE' } as const)
      : bodyKind === 'RAW'
        ? ({ kind: 'RAW', language, text: bodyText } as const)
        : bodyKind === 'URLENCODED'
          ? ({ kind: 'URLENCODED', parts: bodyText.split('&').filter(Boolean).map((seg) => {
              const [k, v = ''] = seg.split('=');
              return { key: decodeURIComponent(k!), value: decodeURIComponent(v), enabled: true };
            }) } as const)
          : ({ kind: 'FORM_DATA', parts: formParts } as const);

  return {
    protocol: 'HTTP',
    method: method as RequestDescriptor['method'],
    url,
    headers,
    params,
    pathVars: [],
    body,
    auth:
      basicUser && basicUser.includes(':')
        ? {
            type: 'BASIC',
            username: basicUser.slice(0, basicUser.indexOf(':')),
            password: basicUser.slice(basicUser.indexOf(':') + 1),
          }
        : { type: 'NONE' },
    settings: {
      followRedirects,
      maxRedirects: 10,
      sslVerify,
      timeoutMs: timeoutMs ?? 60_000,
      encoding: 'utf8',
      cookieJar: true,
      decompress: true,
    },
  };
}

/** Tokenizer that handles single quotes, double quotes, escapes, line continuations. */
function tokenize(input: string): string[] {
  // Drop trailing line continuations.
  const flat = input.replace(/\\\r?\n/g, ' ');
  const out: string[] = [];
  let cur = '';
  let q: '"' | "'" | null = null;
  for (let i = 0; i < flat.length; i++) {
    const c = flat[i]!;
    if (q) {
      if (c === q) {
        q = null;
      } else if (c === '\\' && q === '"') {
        cur += flat[++i] ?? '';
      } else {
        cur += c;
      }
    } else if (c === '"' || c === "'") {
      q = c;
    } else if (c === '\\') {
      cur += flat[++i] ?? '';
    } else if (/\s/.test(c)) {
      if (cur) {
        out.push(cur);
        cur = '';
      }
    } else {
      cur += c;
    }
  }
  if (cur) out.push(cur);
  return out;
}
