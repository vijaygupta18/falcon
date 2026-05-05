import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import { execute } from './execute';
import { registerWsBridge } from './ws';
import { RequestDescriptorSchema } from '@falcon/types';

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } });

app.register(async (instance) => {
  await instance.register(websocket);
  registerWsBridge(instance);
});

app.get('/health', () => ({ ok: true, service: 'falcon-proxy' }));

app.post('/execute', async (req, reply) => {
  const parsed = RequestDescriptorSchema.safeParse(req.body);
  if (!parsed.success) {
    reply.code(400);
    return { error: 'Invalid request descriptor', issues: parsed.error.issues };
  }
  try {
    const result = await execute(parsed.data);
    return result;
  } catch (e) {
    req.log.error(e);
    reply.code(500);
    return { error: (e as Error).message };
  }
});

const port = Number(process.env.PORT ?? 3001);
app
  .listen({ host: '0.0.0.0', port })
  .then(() => app.log.info(`Falcon proxy listening on :${port}`))
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
