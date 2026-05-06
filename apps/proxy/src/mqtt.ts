import mqtt, { type MqttClient } from 'mqtt';
import type { FastifyInstance } from 'fastify';

/**
 * MQTT bridge over WebSocket. Browser opens /mqtt-bridge, sends:
 *   { type: "connect", brokerUrl, clientId?, username?, password?, version? }
 * Then:
 *   { type: "subscribe", topic, qos? }
 *   { type: "publish", topic, payload, qos?, retain? }
 *   { type: "unsubscribe", topic }
 *   { type: "disconnect" }
 *
 * Receives: { type: "connected"|"message"|"error"|"close", ... }
 */
export function registerMqttBridge(app: FastifyInstance) {
  app.get('/mqtt-bridge', { websocket: true }, (conn) => {
    let client: MqttClient | null = null;
    const send = (msg: unknown) => {
      try { conn.send(JSON.stringify(msg)); } catch { /* ignore */ }
    };

    conn.on('message', (raw) => {
      let msg: any;
      try { msg = JSON.parse(raw.toString()); } catch { send({ type: 'error', message: 'bad frame' }); return; }

      if (msg.type === 'connect') {
        try {
          client = mqtt.connect(msg.brokerUrl, {
            clientId: msg.clientId,
            username: msg.username,
            password: msg.password,
            protocolVersion: msg.version === 5 ? 5 : 4,
            reconnectPeriod: 0,
            connectTimeout: 5000,
          });
        } catch (e) {
          send({ type: 'error', message: (e as Error).message });
          return;
        }
        client.on('connect', () => send({ type: 'connected', ts: Date.now() }));
        client.on('message', (topic, payload, packet) => {
          send({
            type: 'message',
            direction: 'in',
            topic,
            payload: payload.toString('utf8'),
            qos: packet.qos,
            ts: Date.now(),
          });
        });
        client.on('error', (err) => send({ type: 'error', message: err.message }));
        client.on('close', () => send({ type: 'close', ts: Date.now() }));
        return;
      }
      if (!client) {
        send({ type: 'error', message: 'not connected' });
        return;
      }
      if (msg.type === 'subscribe') {
        client.subscribe(msg.topic, { qos: msg.qos ?? 0 }, (err) => {
          if (err) send({ type: 'error', message: err.message });
          else send({ type: 'subscribed', topic: msg.topic });
        });
      } else if (msg.type === 'publish') {
        client.publish(msg.topic, String(msg.payload ?? ''), { qos: msg.qos ?? 0, retain: !!msg.retain }, (err) => {
          if (err) send({ type: 'error', message: err.message });
          else send({ type: 'message', direction: 'out', topic: msg.topic, payload: msg.payload, ts: Date.now() });
        });
      } else if (msg.type === 'unsubscribe') {
        client.unsubscribe(msg.topic);
      } else if (msg.type === 'disconnect') {
        client.end(true);
      }
    });

    conn.on('close', () => {
      try { client?.end(true); } catch { /* ignore */ }
    });
  });
}
