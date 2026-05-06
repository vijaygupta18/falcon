import { request as undiciRequest } from 'undici';
import type { FastifyReply, FastifyRequest } from 'fastify';

/**
 * SSE streaming proxy. Client posts a request descriptor; the proxy opens
 * the upstream connection and forwards every chunk as a Server-Sent Event
 * to the browser. Browser uses EventSource on the proxy URL.
 *
 * POST /sse-stream  body: RequestDescriptor (HTTP)
 *   reply: text/event-stream
 *     event: chunk    data: <body chunk text>
 *     event: header   data: { status, headers }
 *     event: end      data: { totalMs, bytes }
 *     event: error    data: { message }
 */
export async function streamSse(req: FastifyRequest, reply: FastifyReply) {
  const desc = req.body as {
    method: string;
    url: string;
    headers?: { key: string; value: string }[];
    body?: any;
  };

  reply.raw.setHeader('content-type', 'text/event-stream');
  reply.raw.setHeader('cache-control', 'no-cache, no-transform');
  reply.raw.setHeader('connection', 'keep-alive');
  reply.raw.setHeader('x-accel-buffering', 'no');

  const send = (event: string, data: unknown) => {
    reply.raw.write(`event: ${event}\n`);
    reply.raw.write(`data: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`);
  };

  const t0 = Date.now();
  let bytes = 0;
  try {
    const headers: Record<string, string> = { accept: 'text/event-stream' };
    for (const h of desc.headers ?? []) headers[h.key] = h.value;
    const upstream = await undiciRequest(desc.url, {
      method: desc.method as any,
      headers,
      bodyTimeout: 0,
      headersTimeout: 30_000,
    });
    send('header', {
      status: upstream.statusCode,
      headers: Object.fromEntries(Object.entries(upstream.headers)),
    });
    for await (const chunk of upstream.body) {
      const text = chunk.toString('utf8');
      bytes += chunk.length;
      send('chunk', text);
    }
    send('end', { totalMs: Date.now() - t0, bytes });
  } catch (e) {
    send('error', { message: (e as Error).message });
  }
  reply.raw.end();
}
