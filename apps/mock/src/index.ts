import Fastify from 'fastify';
import { db } from '@falcon/db';
import { interpolate } from '@falcon/templating';

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } });

const BASE_DOMAIN = process.env.MOCK_BASE_DOMAIN ?? 'mock.falcon.local';

app.get('/health', () => ({ ok: true, service: 'falcon-mock' }));

app.all('/*', async (req, reply) => {
  const host = (req.headers.host ?? '').split(':')[0]!;
  if (!host.endsWith(`.${BASE_DOMAIN}`)) {
    reply.code(404);
    return { error: 'No mock server bound to this host' };
  }
  const slug = host.slice(0, -1 * (BASE_DOMAIN.length + 1));
  const mock = await db.mockServer.findUnique({
    where: { subdomainSlug: slug },
    include: {
      collection: {
        include: {
          requests: { include: { examples: true }, orderBy: { order: 'asc' } },
        },
      },
    },
  });
  if (!mock) {
    reply.code(404);
    return { error: 'Mock not found' };
  }

  const url = new URL(req.url, `http://${host}`);
  const path = url.pathname;
  const candidates = mock.collection.requests.filter((r) => {
    const reqPath = safePath(r.url);
    return r.method === req.method && (reqPath === path || pathMatches(reqPath, path));
  });
  const fallback = mock.collection.requests.find((r) => r.method === req.method);
  const chosen = candidates[0] ?? fallback;
  const example = chosen?.examples?.[0];

  await db.mockHit.create({
    data: {
      mockServerId: mock.id,
      matchedResponseId: null,
      request: {
        method: req.method,
        path,
        headers: req.headers,
        query: Object.fromEntries(url.searchParams),
      },
    },
  });

  if (!example) {
    reply.code(501);
    return {
      error: 'No example saved for a matching request',
      tried: { method: req.method, path },
      hint: 'Send a request in Falcon and use "Save as example" in the response panel.',
    };
  }

  const snap: any = example.responseSnapshot;
  const status = snap?.status ?? 200;
  const headers: Array<{ key: string; value: string }> = snap?.headers ?? [];
  const bodyText: string = snap?.bodyText ?? '';

  reply.code(status);
  for (const h of headers) {
    if (['transfer-encoding', 'content-length', 'connection'].includes(h.key.toLowerCase())) continue;
    reply.header(h.key, interpolate(h.value, {} as any));
  }
  return interpolate(bodyText, {} as any);
});

function safePath(u: string): string {
  try {
    return new URL(u, 'http://x.local').pathname;
  } catch {
    return u;
  }
}

function pathMatches(template: string, actual: string): boolean {
  const pattern = template
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\:[A-Za-z0-9_]+/g, '[^/]+')
    .replace(/\\{[A-Za-z0-9_]+\\}/g, '[^/]+');
  return new RegExp(`^${pattern}$`).test(actual);
}

const port = Number(process.env.PORT ?? 3003);
app
  .listen({ host: '0.0.0.0', port })
  .then(() => app.log.info(`Falcon mock listening on :${port}`))
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
