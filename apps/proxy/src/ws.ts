import { WebSocket as WS } from 'ws';
import type { FastifyInstance } from 'fastify';

interface WSConnect {
  url: string;
  headers?: Record<string, string>;
  protocols?: string[];
}

/**
 * Web↔proxy WebSocket bridge.
 *
 * Browser opens a WS to /ws-bridge?clientId=… with first message:
 *   { type: "connect", url, headers, protocols }
 * The proxy opens the upstream WS and forwards both directions.
 *
 * Subsequent messages from browser:
 *   { type: "send", payload: <string|json>, format: "text"|"json"|"binary" }
 *   { type: "close", code?, reason? }
 *
 * Messages from proxy → browser:
 *   { type: "open", protocol, headers }
 *   { type: "message", direction: "in"|"out", payload, ts }
 *   { type: "error", message }
 *   { type: "close", code, reason }
 */
export function registerWsBridge(app: FastifyInstance) {
  app.get('/ws-bridge', { websocket: true }, (conn) => {
    let upstream: WS | null = null;

    const send = (msg: unknown) => {
      try {
        conn.send(JSON.stringify(msg));
      } catch {
        /* ignore */
      }
    };

    conn.on('message', (raw) => {
      let msg: any;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        send({ type: 'error', message: 'invalid client frame' });
        return;
      }

      if (msg.type === 'connect') {
        const config = msg as WSConnect;
        try {
          upstream = new WS(config.url, config.protocols ?? [], {
            headers: config.headers ?? {},
          });
        } catch (e) {
          send({ type: 'error', message: (e as Error).message });
          return;
        }
        upstream.on('open', () => {
          send({ type: 'open', protocol: upstream?.protocol ?? '', ts: Date.now() });
        });
        upstream.on('message', (data, isBinary) => {
          const payload = isBinary
            ? Buffer.from(data as Buffer).toString('base64')
            : data.toString();
          send({
            type: 'message',
            direction: 'in',
            payload,
            binary: isBinary,
            ts: Date.now(),
          });
        });
        upstream.on('error', (err) => {
          send({ type: 'error', message: err.message });
        });
        upstream.on('close', (code, reason) => {
          send({ type: 'close', code, reason: reason.toString(), ts: Date.now() });
        });
        return;
      }

      if (msg.type === 'send' && upstream?.readyState === WS.OPEN) {
        const payload = String(msg.payload ?? '');
        upstream.send(payload, (err) => {
          if (err) send({ type: 'error', message: err.message });
          else
            send({
              type: 'message',
              direction: 'out',
              payload,
              binary: false,
              ts: Date.now(),
            });
        });
        return;
      }

      if (msg.type === 'close' && upstream) {
        upstream.close(msg.code ?? 1000, msg.reason ?? '');
      }
    });

    conn.on('close', () => {
      try {
        upstream?.close();
      } catch {
        /* ignore */
      }
    });
  });
}
