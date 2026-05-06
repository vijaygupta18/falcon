/// <reference types="chrome" />

interface Capture {
  method: string;
  url: string;
  startedAt: number;
  requestHeaders?: Array<{ name: string; value: string }>;
}

const inflight = new Map<string, Capture>();
let active = false;
let apiUrl = 'http://localhost:3000';
let apiKey = '';
let sessionId = '';

chrome.storage.local.get(['active', 'apiUrl', 'apiKey', 'sessionId'], (s) => {
  active = !!s.active;
  apiUrl = s.apiUrl || apiUrl;
  apiKey = s.apiKey || '';
  sessionId = s.sessionId || '';
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.active) active = changes.active.newValue;
  if (changes.apiUrl) apiUrl = changes.apiUrl.newValue;
  if (changes.apiKey) apiKey = changes.apiKey.newValue;
  if (changes.sessionId) sessionId = changes.sessionId.newValue;
});

chrome.webRequest.onBeforeRequest.addListener(
  (d) => {
    if (!active) return;
    inflight.set(d.requestId, {
      method: d.method,
      url: d.url,
      startedAt: Date.now(),
    });
  },
  { urls: ['<all_urls>'] },
);

chrome.webRequest.onSendHeaders.addListener(
  (d) => {
    if (!active) return;
    const cap = inflight.get(d.requestId);
    if (cap) cap.requestHeaders = d.requestHeaders ?? [];
  },
  { urls: ['<all_urls>'] },
  ['requestHeaders'],
);

chrome.webRequest.onCompleted.addListener(
  async (d) => {
    if (!active || !sessionId || !apiKey) {
      inflight.delete(d.requestId);
      return;
    }
    const cap = inflight.get(d.requestId);
    inflight.delete(d.requestId);
    if (!cap) return;
    try {
      await fetch(`${apiUrl}/api/cli/capture`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          sessionId,
          request: {
            method: cap.method,
            url: cap.url,
            headers: cap.requestHeaders ?? [],
          },
          response: {
            status: d.statusCode,
            headers: d.responseHeaders ?? [],
          },
        }),
      });
    } catch {
      /* swallow */
    }
  },
  { urls: ['<all_urls>'] },
  ['responseHeaders'],
);
