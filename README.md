# Falcon

A full-parity Postman alternative — web SaaS, multi-user. Workspaces,
collections, environments, scripts, mocks, real-time runner, history,
import/export, code-gen across 18 languages, headless CLI. Local-first
ergonomics, no forced cloud, no per-seat tax.

## Quick start (one-time)

```bash
pnpm install
cp .env.example .env             # generates secrets next step

# create AUTH_SECRET + VAULT_KEY
SECRET=$(openssl rand -base64 32 | tr -d '\n')
sed -i '' "s|AUTH_SECRET=\".*\"|AUTH_SECRET=\"$SECRET\"|" .env
VAULT=$(openssl rand -base64 32 | tr -d '\n')
sed -i '' "s|VAULT_KEY=\"\"|VAULT_KEY=\"$VAULT\"|" .env

# symlink .env into apps that need it
ln -sf ../../.env apps/web/.env
ln -sf ../../.env apps/proxy/.env
ln -sf ../../.env apps/mock/.env
ln -sf ../../.env packages/db/.env

# bring up infra
pnpm infra:up                    # Postgres + Redis + Minio + Mailhog + Adminer

# create schema
pnpm db:migrate
pnpm db:seed                     # creates demo@falcon.local user/org/workspace
```

## Run

```bash
# web on :3000
pnpm --filter @falcon/web dev

# proxy on :3001 (executes outbound HTTP / scripts auth signing)
pnpm --filter @falcon/proxy dev

# mock server on :3003 (serves examples on subdomain)
pnpm --filter @falcon/mock dev

# all together
pnpm dev
```

Open http://localhost:3000 → click "Get started" → on the login page, click
**"Dev: sign in as demo user"** (skips Google OAuth in dev).

## What's there

| Feature | Status |
|---|---|
| Sign in (Google OAuth + dev backdoor) | ✓ |
| Workspaces (multi, create + switch) | ✓ |
| Collections + folders (nested) | ✓ |
| Save/load requests | ✓ |
| All 12 auth types (server-side signers) | ✓ |
| Environments + globals + variable interpolation | ✓ |
| ~100 dynamic vars (`{{$randomUUID}}` etc.) | ✓ |
| Pre-request + Test scripts (`pm.*` API) | ✓ |
| Console + test results in response | ✓ |
| Body kinds: none, raw, urlencoded, form-data | ✓ |
| Code generation across 18 languages | ✓ |
| Import: curl, Postman v2.1, Insomnia v4, OpenAPI 3.x, HAR | ✓ |
| Export: Postman v2.1, HAR, Falcon-native YAML | ✓ |
| History (per-user, click to inspect) | ✓ |
| Collection runner (iterations, delay, results) | ✓ |
| Mock servers (subdomain routing, hits log) | ✓ |
| Workspace admin: members, roles, invitations | ✓ |
| Headless CLI (`falcon run`) — Newman-compatible | ✓ |
| Real-time collab (Yjs/Hocuspocus) | TODO |
| WebSocket / GraphQL / gRPC / MQTT clients | TODO |
| Performance testing | TODO |
| Visual Flows canvas | TODO |
| AI Postbot (NL→request, explain error, gen tests) | TODO |
| Browser interceptor extension | TODO |

## Local URLs

- Web: http://localhost:3000
- Proxy: http://localhost:3001/health
- Mock: http://localhost:3003/health (served via `*.mock.falcon.local:3003`)
- Mailhog: http://localhost:8025
- Adminer: http://localhost:8080 — Server `postgres`, User `falcon`, Pass `falcon`, DB `falcon`
- Minio: http://localhost:9001 (admin: `falcon` / `falconsecret`)

## Mock servers (dev)

Mocks are served on `<slug>.mock.falcon.local:3003`. Add this to `/etc/hosts`
to resolve all subdomains to localhost:

```
127.0.0.1 mock.falcon.local
127.0.0.1 demo.mock.falcon.local
# … add per slug, OR use a dnsmasq/wildcard plugin
```

Or simply test with curl:

```bash
curl -H "Host: <your-slug>.mock.falcon.local" http://localhost:3003/some/path
```

## CLI

```bash
pnpm --filter @falcon/cli build
node apps/cli/dist/index.js --help

# Run a Postman/Insomnia/Falcon export against any API:
node apps/cli/dist/index.js run ./collection.json -e ./env.json -n 5

# Run a saved collection by ID (needs API key):
node apps/cli/dist/index.js run <collection-id> --api-key <key>
```

## Layout

```
apps/
  web/         Next.js 15 — main UI
  proxy/       Fastify + undici — HTTP executor with all 12 auth signers
  mock/        Fastify — mock server runtime (subdomain routing)
  worker/      BullMQ — monitors / perf (stub, schema ready)
  collab/      Hocuspocus — real-time CRDT (stub, schema ready)
  cli/         falcon CLI — Newman-equivalent
  extension/   Chrome MV3 interceptor (stub)

packages/
  db/          Prisma schema + client (~30 models, full Postman parity)
  types/       Shared Zod schemas
  templating/  {{var}} interpolation + ~100 dynamic vars
  sandbox/     pm.* shim using Node `vm` (swap to isolated-vm in prod)
  codegen/     18 language generators
  import/      curl / Postman / Insomnia / OpenAPI / HAR parsers
  export/      Postman / HAR / Falcon-native YAML emitters
  auth/        NextAuth wiring (Google + Prisma adapter)
  ui/          shadcn/ui + custom Falcon components
  sdk/         Public API SDK (stub)
```

## Architecture decisions

- **Server-side HTTP execution**: browsers can't make arbitrary cross-origin
  requests; the proxy on `:3001` does the heavy lifting and applies all 12
  auth signers (AWS SigV4, OAuth 1/2, Hawk, Akamai EdgeGrid, ASAP, Digest…).
- **SSRF guard** in proxy: blocks RFC1918 / loopback / link-local by default;
  override with `PROXY_ALLOW_PRIVATE=1` for self-host.
- **Variable scopes** mirror Postman: globals → collection → environment → data → local.
- **Scripts** run in a Node `vm` context with timeout; for production swap
  for `isolated-vm` (V8 isolates) — same `pm.*` shim works as-is.
- **Postman compatibility**: import is round-trip with golden test coverage
  planned; Newman exit codes preserved in the CLI.
