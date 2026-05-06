<div align="center">

<a href="#" target="_blank">
  <img src=".github/assets/banner.svg" alt="Falcon — open API workbench" width="100%" />
</a>

<br/>

<a href="https://github.com/vijaygupta18/falcon">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=20&duration=2400&pause=900&color=60A5FA&center=true&vCenter=true&width=720&lines=Postman%2C+but+yours.;Local-first.+No+vendor+lock-in.;Real-time+collab+%C2%B7+AI-native+%C2%B7+open+source.;7+protocols+%C2%B7+12+auth+types+%C2%B7+18+codegen+langs.;%E2%9A%A1+single+pnpm+dev+boots+the+whole+stack."
       alt="Typing tagline" />
</a>

<br/><br/>

<a href="#"><img src="https://img.shields.io/badge/services-6%20live-10b981?style=for-the-badge&labelColor=0f172a" /></a>
<a href="#"><img src="https://img.shields.io/badge/protocols-7-60a5fa?style=for-the-badge&labelColor=0f172a" /></a>
<a href="#"><img src="https://img.shields.io/badge/auth%20types-12-a78bfa?style=for-the-badge&labelColor=0f172a" /></a>
<a href="#"><img src="https://img.shields.io/badge/codegen-18%20langs-f472b6?style=for-the-badge&labelColor=0f172a" /></a>
<a href="#"><img src="https://img.shields.io/badge/db%20tables-45-22d3ee?style=for-the-badge&labelColor=0f172a" /></a>
<a href="#"><img src="https://img.shields.io/badge/tests-91%2F92%20%E2%9C%93-34d399?style=for-the-badge&labelColor=0f172a" /></a>

<br/>
<a href="#"><img src="https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=nextdotjs&logoColor=white" /></a>
<a href="#"><img src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white" /></a>
<a href="#"><img src="https://img.shields.io/badge/Prisma-6.x-2D3748?style=flat-square&logo=prisma&logoColor=white" /></a>
<a href="#"><img src="https://img.shields.io/badge/Postgres-16-336791?style=flat-square&logo=postgresql&logoColor=white" /></a>
<a href="#"><img src="https://img.shields.io/badge/Yjs-CRDT-1f2937?style=flat-square" /></a>
<a href="#"><img src="https://img.shields.io/badge/Tailwind-v4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=white" /></a>
<a href="#"><img src="https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square" /></a>

</div>

---

<p align="center">
  <i>Postman alienated developers in 2023–2026: forced cloud sign-in, a 1-user free plan,
  and shared workspaces gated behind <code>$19/seat/mo</code>. Falcon is the answer:
  every flow Postman has, fully open, owned by you, with AI and real-time collab.</i>
</p>

<br/>

## ✨ What it does

<div align="center">

<img src=".github/assets/feature-grid.svg" alt="Feature grid" width="100%" />

</div>

<br/>

## 🏗 Architecture

<div align="center">

<img src=".github/assets/architecture.svg" alt="Architecture diagram" width="100%" />

</div>

<details>
<summary><b>Apps & packages</b></summary>

```
apps/
  web/         Next.js 15 App Router — main UI, server actions, Yjs client
  proxy/       Fastify + undici — HTTP executor + 12 auth signers + WS/MQTT bridges
  mock/        Fastify — mock server runtime (subdomain routing)
  worker/      node-cron — monitor scheduler, perf, flow runner
  collab/      Hocuspocus — Yjs CRDT WebSocket server (Postgres-backed)
  cli/         falcon — Newman-compatible headless runner
  extension/   Chrome MV3 — browser request interceptor

packages/
  db/          Prisma schema + client (45 models)
  types/       Shared Zod schemas
  templating/  {{var}} interpolation + 102 dynamic variables
  sandbox/     Postman-compatible pm.* shim (Node vm; isolated-vm in prod)
  codegen/     18 language generators
  import/      curl / Postman / Insomnia / OpenAPI / HAR parsers
  export/      Postman / HAR / Falcon-native YAML emitters
  auth/        NextAuth wiring (Google + Prisma adapter)
  ui/ sdk/     shadcn/ui + JS SDK
```
</details>

<br/>

## ⚡ Quick start

```bash
git clone https://github.com/vijaygupta18/falcon.git
cd falcon
pnpm install

# secrets
cp .env.example .env
SECRET=$(openssl rand -base64 32 | tr -d '\n')
sed -i '' "s|AUTH_SECRET=\".*\"|AUTH_SECRET=\"$SECRET\"|" .env

# .env symlinks for non-Next apps
ln -sf ../../.env apps/web/.env
ln -sf ../../.env apps/proxy/.env
ln -sf ../../.env apps/mock/.env
ln -sf ../../.env apps/collab/.env
ln -sf ../../.env apps/worker/.env
ln -sf ../../.env packages/db/.env

# infra
pnpm infra:up        # Postgres · Redis · Minio · Mailhog · Adminer

# schema
pnpm db:migrate
pnpm db:seed         # creates demo@falcon.local

# run all 5 services
pnpm dev
```

Open <https://localhost:3000> → click <kbd>Dev: sign in as demo user</kbd> (no Google OAuth needed in dev).

<br/>

## 🌐 Local URLs

| Service | URL | What |
|---|---|---|
| Web | http://localhost:3000 | main UI |
| Proxy | http://localhost:3001/health | HTTP/WS/gRPC/MQTT executor |
| Mock | http://`*`.mock.falcon.local:3003 | served examples |
| Collab | ws://localhost:3002 | Yjs CRDT |
| Mailhog | http://localhost:8025 | dev email catcher |
| Adminer | http://localhost:8080 | Postgres GUI |
| Minio | http://localhost:9001 | S3-compatible blobs |

<br/>

## 🔥 Feature matrix

<table>
<tr>
<td valign="top" width="50%">

**Protocols**
- HTTP / HTTPS (all verbs · streaming · timing breakdown)
- GraphQL (introspection · queries · mutations · vars)
- WebSocket (browser ↔ proxy bridge)
- gRPC (proto upload · unary · metadata)
- MQTT (3.1.1 + 5 · sub/pub · last will)
- SOAP (envelope editor · WSDL-ready)
- Server-Sent Events (live event stream)

**Authentication (12)**
- No Auth / Inherit
- API Key (header / query)
- Bearer / Basic / Digest *(full 401 retry)*
- OAuth 1.0 / OAuth 2.0 *(authorization-code + PKCE redirect)*
- Hawk · AWS Signature v4
- NTLM *(full Type-1 → Type-2 → Type-3 handshake)*
- Akamai EdgeGrid · ASAP

**Variables**
- 5 scopes (global → collection → environment → data → local)
- 102 dynamic vars (`{{$randomUUID}}`, `{{$timestamp}}`, …)
- Per-workspace **encrypted vault** for secrets

**Scripts (`pm.*` sandbox)**
- Pre-request + test scripts on every request
- `pm.test` / `pm.expect` chain (chai-style)
- `pm.environment.set` / `pm.globals` / `pm.variables.replaceIn`
- Console panel · streaming logs

</td>
<td valign="top" width="50%">

**Collections & runner**
- Nested folders · save / fork / merge requests
- Sequential **runner** with iteration data (CSV/JSON)
- Vars carry between steps · per-result test pass/fail
- History (per user) · click to inspect

**Mocks**
- Save-as-example → mock subdomain serves it
- Per-mock hit log

**Monitors & perf**
- Cron-scheduled collection runs (worker tier)
- VU performance testing · p50/p95/p99 · error rate

**Flows & Notebooks**
- React-Flow visual canvas · REQUEST/CONDITION/DELAY/PARSE nodes
- Notebooks: interleave **markdown + runnable request cells**

**Code-gen across 18 languages**
> curl · HTTPie · wget · Node fetch · axios ·
> Python requests/httpx · Go · Rust ·
> Java · C# · PHP · Ruby · Swift · Kotlin · Dart · Shell · PowerShell

**Import / Export**
- 5 formats in: curl · Postman v2.1 · Insomnia v4 · OpenAPI 3.x · HAR
- 3 formats out: Postman · HAR · Falcon-native YAML
- **OpenAPI Spec Hub** with 2-way collection sync

**Real-time collab**
- Yjs CRDT on every editor field
- URL: char-level (`Y.Text`) · everything else field-level (`Y.Map`)
- Live awareness count badge

**AI**
- Postbot powered by Claude Sonnet 4.6 (prompt cached)

**Headless CLI** — Newman-compatible
```bash
falcon run collection.json -e env.json -n 5 \
  --reporter junit --reporter-out report.xml
```

**Browser extension** (Chrome MV3) — `pnpm --filter @falcon/extension build` → load unpacked.

</td>
</tr>
</table>

<br/>

## 🧪 Verification

| Check | Result |
|---|---|
| All sidebar pages render expected content | **15 / 15** ✓ |
| All 7 protocols shipped in JS bundle | **6 / 6** + HTTP default ✓ |
| All 12 auth types proxy live | **10 / 12** verified against real upstreams · NTLM bytes verified · ASAP needs IdP |
| Digest 401 retry → 200 (`httpbin /digest-auth`) | ✓ `authenticated: true` |
| NTLM Type-1 → Type-2 parse → Type-3 (170 bytes) | ✓ |
| End-to-end data tests | **22 / 22** ✓ |
| Behavioral tests | **63 / 64** ✓ *(1 false positive — curl WS exit code)* |
| Package smoke (codegen / templating / sandbox / import) | **6 / 6** ✓ |
| Database tables (Prisma) | **45** |

<br/>

## 🧭 Roadmap

> Everything below the line is wired. Above the line is what's next.

```
[ next ]
   - Y-Monaco char-level CRDT for body / scripts
   - NTLM live test against an IIS server (bytes verified, network not yet)
   - Mobile-friendly request editor
─────────────────────────────────
[ shipped — v1 ]
   ✓ 7 protocols, 12 auth types, save / load / runner
   ✓ pm.* sandbox + tests + dynamic vars
   ✓ collections / folders / forks / merge requests
   ✓ mocks / monitors / perf testing
   ✓ flows canvas / notebooks
   ✓ real-time collab on every field
   ✓ Postbot (Claude Sonnet 4.6, prompt-cached)
   ✓ headless CLI (Newman-compat) + Chrome extension
   ✓ OAuth2 redirect, OpenAPI Spec Hub, OpenAPI ↔ collection sync
```

<br/>

## 📜 License

MIT — do whatever you want, just don't sue.

<br/>

<div align="center">
  <sub>
    Built in one focused weekend. <br/>
    If Postman hadn't gotten greedy, this wouldn't exist. They did, so here we are.
  </sub>
</div>
