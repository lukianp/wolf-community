# Deployment

How to run HOWL anywhere, with full notes. Choose a path. Everything is self-contained: no third-party APIs, no keys.

- [0. Requirements](#0-requirements)
- [1. Easiest: full-stack Docker (one command)](#1-easiest-full-stack-docker-one-command)
- [2. Setup script](#2-setup-script)
- [3. Manual production](#3-manual-production)
- [4. Environment variables](#4-environment-variables)
- [5. Database: Postgres](#5-database-postgres)
- [6. Redis](#6-redis)
- [7. Migrations](#7-migrations)
- [8. Seeding](#8-seeding)
- [9. Secrets & `.env`](#9-secrets--env)
- [10. Reverse proxy + TLS](#10-reverse-proxy--tls)
- [11. Single-page app serving](#11-single-page-app-serving)
- [12. Health checks](#12-health-checks)
- [13. Backups](#13-backups)
- [14. Upgrades](#14-upgrades)
- [15. Production checklist](#15-production-checklist)
- [16. Troubleshooting](#16-troubleshooting)
- [17. Scaling & hardening notes](#17-scaling--hardening-notes)
- [18. What is NOT production-ready (demo scope)](#18-what-is-not-production-ready-demo-scope)

---

## 0. Requirements

- **Docker + Compose v2** for Option 1; **or** **Node 18+**, **PostgreSQL 16**, **Redis 7**.
- Persistent disk for Postgres. A domain + TLS for public exposure.
- Nothing else. No external services.

---

## 1. Easiest: full-stack Docker (one command)

```bash
git clone <your-repo-url> wolf-community
cd wolf-community

# optional: override secrets/origin (else safe local defaults)
cp apps/api/.env.example apps/api/.env   # NOTE: this file is for LOCAL app runs; in full-stack Docker, secrets come from shell env, see below

docker compose -f docker-compose.full.yml up --build
```

**Important:** `docker-compose.full.yml` reads `JWT_SECRET`, `CORS_ORIGIN`, `VITE_API_URL` from your shell, **not** `apps/api/.env`. Set them in a `.env` **at repo root** for Compose to interpolate, e.g.:

```dotenv
# .env (repo root, gitignored)
JWT_SECRET=<long-random-string>
CORS_ORIGIN=https://howl.example.com
VITE_API_URL=https://api.howl.example.com
```

Behaviour of `docker-compose.full.yml`:
- `postgres` (Postgres 16, `wolf/wolf`, db `wolf`, volume `pgdata-full`, host `5433→5432`, healthcheck).
- `redis` (Redis 7, volume `redisdata-full`, host `6380→6379`, healthcheck).
- `api` (`apps/api/Dockerfile`, `node:20-bookworm`, `npm ci`, `prisma generate`, `tsc`, `apt install openssl`; **`CMD prisma migrate deploy && node dist/index.js`**; `PORT=4000`; `DATABASE_URL=postgresql://wolf:wolf@postgres:5432/wolf`; `REDIS_URL=redis://redis:6379`; `JWT_SECRET` default `change-me-in-production-use-a-long-random-string`; `CORS_ORIGIN` default `http://localhost:5173`; host `4000→4000`; `GET /health`; `depends_on` healthy DBs).
- `web` (`apps/web/Dockerfile`, multi-stage `node:20` build → `nginx:1.27-alpine`; `VITE_API_URL` **build arg** default `http://localhost:4000`; SPA fallback `try_files … /index.html`; hashed `/assets` immutable; host `5173→80`; `depends_on` api healthy).

**Seed once** (optional demo data; **not** automatic, safe on first run):

```bash
docker compose -f docker-compose.full.yml exec api npx tsx prisma/seed.ts
```

Open web `http://localhost:5173`, api `http://localhost:4000`. For a public deploy, set `CORS_ORIGIN` to your web origin and `VITE_API_URL` to your **public** API origin (rebuild web after changing `VITE_API_URL`).

Stop: `docker compose -f docker-compose.full.yml down`. Wipe data: `… down -v`. Persistence: named volumes `pgdata-full`, `redisdata-full`. `.dockerignore` excludes `node_modules`, `dist`, `.env`, `.git`.

### Infra-only compose + run apps on host

`docker-compose.yml` starts **only** Postgres + Redis. Run api/web on host:

```bash
docker compose up -d postgres redis
npm ci && npm --workspace apps/api run db:generate && npm run db:migrate && npm run db:seed   # see notes; db:generate = prisma generate
npm run build
npm start                                   # api  (node dist/index.js), :4000
# serve apps/web/dist with any SPA-capable static server, or `npm run preview`
```

## 2. Setup script

`npm run setup` (see [GETTING-STARTED.md](GETTING-STARTED.md)) is the easiest **local dev** path; for production prefer Option 1. The script starts only infra and applies migrations; you start the app.

## 3. Manual production

```bash
npm ci
cp apps/api/.env.example apps/api/.env     # edit; chmod 600
# provision Postgres + Redis; set DATABASE_URL / REDIS_URL

# api
npm --workspace apps/api run db:generate            # prisma generate
npx --workspace apps/api prisma migrate deploy      # apply committed migrations
npm --workspace apps/api run build                  # tsc -> apps/api/dist
( cd apps/api && npm start )                        # node dist/index.js

# web
npm --workspace apps/web run build                  # apps/web/dist
# serve apps/web/dist as a SPA (any static server / nginx); see §11
```

Order matters: **migrations before start**; **api before web**; for the app itself the build order is web `tsc -b && vite build`. Node 18+. Run api with `NODE_ENV=production`. Keep `JWT_SECRET` stable across restarts (rotating invalidates all sessions).

## 4. Environment variables

### api (`apps/api/.env`, `dotenv`; read in `apps/api/src/env.ts`)

| Var | Default | Required | Notes |
|---|---|---|---|
| `PORT` | `4000` | no | HTTP + Socket.IO port; bound `0.0.0.0`. |
| `DATABASE_URL` | `postgresql://wolf:wolf@localhost:5433/wolf` | **effectively** | Prisma Postgres URL. **No DB → api can’t start.** Must match your Postgres. `env.ts` also writes it back to `process.env.DATABASE_URL`. |
| `REDIS_URL` | `redis://localhost:6380` | **to start** | `apps/api/src/db.ts` connects a `redis` client; api won’t start if Redis is unreachable. Not yet used for state. |
| `JWT_SECRET` | `dev-secret-change-me` | no (default insecure) | HS256 secret for 30-day JWTs. **Set a long random value in production.** Same secret across replicas. |
| `CORS_ORIGIN` | `http://localhost:5173` | no | `@fastify/cors` `origin`; also your web origin. Socket.IO has `cors.origin: "*"` independently (harden in prod). |

### web (`apps/web/.env`, `VITE_*`, **build-time**)

| Var | Default | Notes |
|---|---|---|
| `VITE_API_URL` | `http://localhost:4000` | API origin for Socket.IO. Read at **build** time; rebuild after change. `apps/web/src/socket.ts`. |

### Compose interpolation (`docker-compose.full.yml`, repo-root `.env` or shell)

`JWT_SECRET`, `CORS_ORIGIN`, `VITE_API_URL`. (`docker-compose.yml` infra uses fixed `wolf/wolf`.)

### Feature “flags”
No runtime feature-flag system. Tunables are **code constants**: `SEAT_COUNT=8`, stage `slot=4`, `lastMessageAt` cooldown **200 ms VIP / 600 ms free**, `message` ≤500, `bio` ≤240, `rules` ≤500, `pinnedMessage` ≤200, `CHARMS`, `EXPERIENCES`, `CREDIT_PACKAGES` (seed), VIP `cost` **1000/5000**, `gift reputation +max(1,floor(price/2))`, `level=floor(rep/1000)+1`, leaderboard `take 25`, `notification` `slice(0,20)`, `SEAT` promote `i>0`, `REACTIONS` allowed list. See SOCKET-API.

## 5. Database: PostgreSQL

- **Postgres 16.** Prisma `provider="postgresql"`, `url=env("DATABASE_URL")`.
- **Migrations** in `apps/api/prisma/migrations/*` + `migration_lock.toml`. Apply with `prisma migrate deploy`.
- CUIDs (`@default(cuid())`) for PKs. `@updatedAt`. Cascades documented in DATA-MODEL.
- **Backups:** `pg_dump`/`pg_basebackup` or volume snapshots; PITR if needed. Schema changes via migrations; `prisma db push` only for throwaway local.
- The repo’s `docker-compose` uses `POSTGRES_USER/PASSWORD/DB=wolf`, host `5433→5432`, volume `pgdata`. Full-stack uses `pgdata-full`. Local DB `wolf`, user `wolf`.
- Stop api before `prisma generate` on Windows (Prisma engine `EPERM`).

## 6. Redis

- **Redis 7.** Connected in `apps/api/src/db.ts` (`REDIS_URL`, default `redis://localhost:6380`); `ping` used. **No keys read/written today**; presence/stage are in-memory. api **requires** Redis to start.
- Full-stack: `redis://redis:6379`. Local compose host `6380→6379`. Persistence volume optional. For multi-replica later, use Redis for fan-out (see §17).

## 7. Migrations

```bash
npx --workspace apps/api prisma migrate deploy    # production; applies pending; no dev prompts
npm run db:migrate                                # dev: prisma migrate dev
npx --workspace apps/api prisma generate
```

Committed under `apps/api/prisma/migrations`. `db push` exists for local speed but **not** for prod. `migrate dev` creates migrations locally; `migrate deploy` in CI/prod. Keep `schema.prisma` + migrations in sync. Run `generate` after schema changes.

## 8. Seeding

`apps/api/prisma/seed.ts` (`npm run db:seed`; in container `npx tsx prisma/seed.ts`). **Destructive**: `deleteMany` then recreate. Seeds 10 users (password `password123`, bcrypt 10), 10 channels, memberships, 8 missions, 8 products, 4 credit packages, 6 events, 42 messages, 18 follows, 20 gifts, `banner` setting. **Do not auto-seed in production** (would wipe). Seed a **fresh** DB once if you want a demo. `prisma db seed` isn’t wired (`prisma.seed` not set); use `npx tsx prisma/seed.ts`.

## 9. Secrets & `.env`

- `.env`, `.env.local`, `apps/api/.env`, root `.env`, `node_modules`, `dist`, `*.tsbuildinfo`, `.git` are gitignored. `apps/api/.env.example` + `apps/web/.env.example` are committed (no secrets).
- **Never commit** `JWT_SECRET`, DB passwords, prod URLs. `JWT_SECRET=dev-secret-change-me` default is insecure; override.
- `apps/api/.env` (app run) vs repo-root `.env` (Compose interpolation) vs `apps/web/.env` (`VITE_*`) are distinct.
- `setup.mjs` generates a random 32-byte-hex `JWT_SECRET` when creating `apps/api/.env`.
- HOWL stores no user secrets beyond bcrypt `passwordHash`. JWTs are bearer tokens in `localStorage` (web) + `socket.handshake.auth.token`.

## 10. Reverse proxy + TLS

Put a TLS-terminating proxy (Caddy / nginx / Traefik / cloud LB) in front:

- **web** (nginx container :80) → serve SPA + fallback; expose on `https://your-domain`.
- **api** `:4000` → `https://api.your-domain` (or same domain `/` + `/socket.io`). **Socket.IO needs WebSocket upgrade + long-polling passthrough** and **sticky sessions** if >1 api replica (not supported today; run one). Forward `Host`, `X-Forwarded-*`.
- Set `CORS_ORIGIN=https://your-domain`, `VITE_API_URL=https://api.your-domain`, `JWT_SECRET`.
- nginx for api snippet:
  ```nginx
  location / { proxy_pass http://api:4000; proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade";
    proxy_set_header Host $host; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; }
  ```
- Socket.IO `cors.origin:"*"` on api; HTTP CORS uses `CORS_ORIGIN`. Tighten in prod.

## 11. Single-page app serving

`apps/web` builds to `apps/web/dist`. Serve with **SPA fallback to `/index.html`**. Included `apps/web/nginx.conf` (nginx `try_files $uri $uri/ /index.html`, immutable `/assets`, `listen 80`). `vite preview` also works (dev-oriented). Client routes (`/discover`, `/g/:id`, `/stars`, `/vip`, …) must not 404 on refresh. Web build does **not** require api at build time, only `VITE_API_URL`.

## 12. Health checks

- `GET /health` → `{ "ok": true }`. api Docker `healthcheck` uses `fetch('/health')`. No DB/Redis check inside `/health` (it returns ok if process is up; api wouldn’t start without DB/Redis). Web container has no app healthcheck (nginx). `docker compose … ps`.

## 13. Backups

- `pg_dump $DATABASE_URL > backup.sql`; restore `psql … < backup.sql`. Snapshot `pgdata`/`pgdata-full`. Redis isn’t source-of-truth. `docker compose down` keeps volumes; `down -v` deletes.

## 14. Upgrades

1. `git pull`; `npm ci`; `prisma generate`.
2. `prisma migrate deploy` (non-destructive forward migrations).
3. Rebuild api + web; restart api; **re-seed only on a fresh DB**.
4. `JWT_SECRET` unchanged → sessions survive. `VITE_API_URL` unchanged → no web rebuild needed.
5. Re-run `npm run typecheck`, `npm run build`, `node scripts/smoke.mjs` (seeded) before promoting.

## 15. Production checklist

- [ ] Node 18+; Postgres 16; Redis 7 reachable.
- [ ] `JWT_SECRET` long random; not default; stable; not in git.
- [ ] `DATABASE_URL`, `REDIS_URL` correct; `CORS_ORIGIN` = web origin; `VITE_API_URL` = public api origin.
- [ ] `prisma migrate deploy` succeeded; no pending.
- [ ] `npm run build` clean; `tsc` clean.
- [ ] api `NODE_ENV=production`; `0.0.0.0`.
- [ ] Web served with SPA fallback; TLS; reverse proxy WebSocket.
- [ ] **Not auto-seeding** production; seeded only a fresh DB once if desired.
- [ ] Persistent volume; backups scheduled.
- [ ] Socket.IO CORS / HTTP CORS reviewed; rate limits reviewed (demo currently minimal).
- [ ] `.env`/secrets not committed.
- [ ] `GET /health` 200.
- [ ] Known limits acknowledged: no real voice, no payments, no OAuth, no admin role, single-process, in-memory realtime (see §18).

## 16. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| api exits; can’t connect DB | `DATABASE_URL`, Postgres up, port `5433→5432`/`postgres:5432`, `pg_isready`; run `migrate deploy`. |
| api exits; Redis | `REDIS_URL`, Redis up `6380→6379` / `redis:6379`; `redis-cli ping`. |
| `prisma generate` `EPERM … query_engine-windows.dll.node` | api/web process holding engine; stop it; re-run (Windows). |
| `prisma migrate deploy` fails | pending/incompatible; check `migrations/`; don’t `db push` prod; backup first. |
| Web blank / can’t reach API | `VITE_API_URL`, `CORS_ORIGIN`, api `:4000`, **rebuild web** after `VITE_API_URL` change, hard refresh. |
| CORS error | `CORS_ORIGIN` exact origin (scheme+host+port); Socket.IO separate `cors`. |
| 404 on refresh `/g/...` | SPA fallback; use included nginx or `vite preview`. |
| Socket `request` timeout (10s) | api reachable; `transports:["websocket"]`; check api logs; `unknown command`. |
| First `request` on connect dropped | **Fixed** — listeners attach synchronously; handlers `await ready`. |
| `user get` timeout once after reconnect | was the race; fixed. |
| `VIP only channel` / `VIP lounge — members only` | need `vipTier` vip/premium; upgrade. |
| `slow down a little` | per-user cooldown 200/600ms; VIP faster. |
| `you already have … access` | `user upgrade vip` when already tier; not a bug. |
| `not enough credits — top up in the Store` | insufficient; `store purchase credits`. |
| Port in use | change `PORT` / Vite port / compose mappings; update `CORS_ORIGIN`,`VITE_API_URL`. |
| Stale `.tsbuildinfo` | `rm` `*.tsbuildinfo`; rebuild. |
| `npx prisma db seed` no-op/fails | use `npx tsx prisma/seed.ts`. |
| `@wolf/shared` | workspace; `npm ci`; not imported by apps. |
| Presence lost after restart | in-memory; expected. |

## 17. Scaling & hardening notes

**Today:** single-process api; in-memory `online`, `channelPresence`, `stageRooms`, `roomPromises`, `lastMessageAt`; Socket.IO default adapter. **Not** horizontally scalable. To scale: Socket.IO Redis adapter; move presence/stage to Redis/Postgres; sticky sessions or shared store; leader/standby; shard. **Security to add for prod:** real auth (OAuth, verification, reset, MFA), `JWT_SECRET` rotation, refresh tokens, **admin RBAC**, channel-role enforcement, per-command authorization audit, rate limiting, input sanitization, SSRF-safe avatar URLs, CSRF n/a (token auth), CORS lockdown, HTTPS, security headers, CSP, secret manager, audit logs, `helmet`. **Reliability:** DB pooling, retries, graceful shutdown, observability (logs/metrics/traces), backups/DR, idempotent handlers. **Voice:** real WebRTC/SFU + TURN + recording consent if adding audio. **Payments:** real provider + webhooks + receipts + refunds; `priceUsd` currently inert. **Games:** real engines. Demo scope in §18.

## 18. What is NOT production-ready (demo scope)

Mirrors README “Honest scope”. **No real voice/audio** (stage is a realtime state machine; no WebRTC/SFU; `speaking` flag; no recording). **No payments** (`priceUsd` inert; credits are in-app; no checkout). **No OAuth / email verification / password reset.** **No game engine** (`/gaming` + `experience build` `launchUrl:null`; local-only table chat; demo labels). **Admin has no role check; channel roles not enforced.** **Single-process; in-memory realtime; no shared Redis fan-out.** **Minimal rate limiting; no global throttling.** **No persisted notifications; no reaction persistence.** **`packages/shared` `VIP_PERKS` not read by server.** **No automated browser tests; no CI; no i18n beyond EN/AR.** **Demo seeded `.local` users + `password123`.** **`CORS_ORIGIN` api but `*` Socket.IO.** Review before exposing publicly.

---

See [CONFIGURATION.md](CONFIGURATION.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [GETTING-STARTED.md](GETTING-STARTED.md).

