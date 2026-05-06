import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import { execute } from './execute';
import { registerWsBridge } from './ws';
import { registerMqttBridge } from './mqtt';
import { executeGrpc, listProtoServices } from './grpc';
import { streamSse } from './sse';
import { RequestDescriptorSchema } from '@falcon/types';

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } });

app.register(async (instance) => {
  await instance.register(websocket);
  registerWsBridge(instance);
  registerMqttBridge(instance);
});

app.get('/health', () => ({ ok: true, service: 'falcon-proxy' }));

app.post('/execute', async (req, reply) => {
  const parsed = RequestDescriptorSchema.safeParse(req.body);
  if (!parsed.success) {
    reply.code(400);
    return { error: 'Invalid request descriptor', issues: parsed.error.issues };
  }
  try {
    return await execute(parsed.data);
  } catch (e) {
    req.log.error(e);
    reply.code(500);
    return { error: (e as Error).message };
  }
});

app.post('/grpc/execute', async (req, reply) => {
  try {
    return await executeGrpc(req.body as any);
  } catch (e) {
    reply.code(500);
    return { ok: false, error: (e as Error).message };
  }
});

app.post('/grpc/parse', async (req, reply) => {
  try {
    return { services: listProtoServices((req.body as any).protoSource) };
  } catch (e) {
    reply.code(400);
    return { services: [], error: (e as Error).message };
  }
});

app.post('/sse-stream', streamSse);

const port = Number(process.env.PORT ?? 3001);
app
  .listen({ host: '0.0.0.0', port })
  .then(() => app.log.info(`Falcon proxy listening on :${port}`))
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
