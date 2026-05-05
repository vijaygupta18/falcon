import type { RequestDescriptor } from '@falcon/types';

export function toHar(reqs: Array<{ request: RequestDescriptor; ranAt?: string }>): unknown {
  return {
    log: {
      version: '1.2',
      creator: { name: 'Falcon', version: '0.0.0' },
      entries: reqs.map((r) => ({
        startedDateTime: r.ranAt ?? new Date().toISOString(),
        time: 0,
        request: {
          method: r.request.method,
          url: r.request.url,
          httpVersion: 'HTTP/1.1',
          headers: r.request.headers.map((h) => ({ name: h.key, value: h.value })),
          queryString: r.request.params.map((p) => ({ name: p.key, value: p.value })),
          headersSize: -1,
          bodySize: -1,
        },
        cache: {},
        timings: { send: 0, wait: 0, receive: 0 },
      })),
    },
  };
}
