# Falcon

A full-parity Postman clone, web SaaS. Workspaces, collections, environments, scripts, mocks, monitors, perf testing, flows, real-time collab — everything.

## Quick start

```bash
pnpm install
cp .env.example .env
pnpm infra:up        # Postgres + Redis + Minio + Mailhog
pnpm db:migrate
pnpm dev
```

- Web: http://localhost:3000
- Proxy: http://localhost:3001
- Collab WS: ws://localhost:3002
- Mock server: http://*.mock.falcon.local:3003 (add to /etc/hosts)
- Mailhog: http://localhost:8025
- Adminer: http://localhost:8080
- Minio: http://localhost:9001 (admin: falcon / falconsecret)

## Layout

```
apps/
  web/         Next.js 15 App Router — main UI
  proxy/       HTTP/WS/gRPC/MQTT executor
  worker/      BullMQ workers (monitors, perf, flows)
  mock/        Mock server runtime
  collab/      Yjs/Hocuspocus WS server
  cli/         `falcon` CLI
  extension/   Chrome MV3 interceptor

packages/
  db/          Prisma schema + client
  types/       Shared TS types
  sandbox/     isolated-vm + pm.* shim
  codegen/     30+ language code generators
  import/      Postman/Insomnia/OpenAPI/curl/HAR import
  export/      Export formats
  auth/        NextAuth config
  ui/          shadcn/ui + Falcon components
  sdk/         Public API SDK
  templating/  Variable interpolation + dynamic vars
```

See `/Users/vijaygupta/.claude/plans/scripts-env-collection-import-spicy-coral.md` for the full plan.
