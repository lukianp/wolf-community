# Configuration

All configuration is environment variables. No config files other than `apps/api/.env`, `apps/web/.env`, and repo-root `.env` (Compose). No secrets in code. `.env*` (except `*.example`) are gitignored.

## api — `apps/api/.env`

Loaded by `dotenv` (`apps/api/src/env.ts`, `import "dotenv/config"`). Copy `apps/api/.env.example`. Shape:

```dotenv
PORT=4000
DATABASE_URL=postgresql://wolf:wolf@localhost:5433/wolf
REDIS_URL=redis://localhost:6380
JWT_SECRET=dev-secret-change-me
CORS_ORIGIN=http://localhost:5173
```

| Var | Default | Notes |
|---|---|---|
| `PORT` | `4000` | `Number(PORT ?? 4000)`. Bound `0.0.0.0`. |
| `DATABASE_URL` | `postgresql://wolf:wolf@localhost:5433/wolf` | Prisma. Required. `env.ts` sets `process.env.DATABASE_URL = env.databaseUrl`. |
| `REDIS_URL` | `redis://localhost:6380` | `redis` client. Required to start. |
| `JWT_SECRET` | `dev-secret-change-me` | HS256, `expiresIn:"30d"`. **Prod: strong random; stable.** |
| `CORS_ORIGIN` | `http://localhost:5173` | `@fastify/cors`. |

`apps/api/.env.example` (committed, no secrets):
```dotenv
PORT=4000
DATABASE_URL=postgresql://wolf:wolf@localhost:5433/wolf
REDIS_URL=redis://localhost:6380
JWT_SECRET=dev-secret-change-me
CORS_ORIGIN=http://localhost:5173
```

## web — `apps/web/.env`

Vite `VITE_*`, **build-time**. `apps/web/src/socket.ts`:
`const URL = import.meta.env?.VITE_API_URL ?? "http://localhost:4000"`.
Copy `apps/web/.env.example`:
```dotenv
VITE_API_URL=http://localhost:4000
```
Rebuild web after changing. No other `VITE_*` are read. `import.meta.env` access is defensive.

## Repo-root `.env` (Docker Compose interpolation for `docker-compose.full.yml`)

```dotenv
JWT_SECRET=...
CORS_ORIGIN=...
VITE_API_URL=...
```
`docker-compose.yml` (infra) uses fixed values; only `docker-compose.full.yml` interpolates `${JWT_SECRET}`, `${CORS_ORIGIN}`, `${VITE_API_URL}`.

## Infra (`docker-compose.yml` / `docker-compose.full.yml`)

| Service | Image | Env | Ports | Volume |
|---|---|---|---|---|
| `postgres` | `postgres:16` | `POSTGRES_USER=wolf`, `POSTGRES_PASSWORD=wolf`, `POSTGRES_DB=wolf` | `5433:5432` | `pgdata` / `pgdata-full` |
| `redis` | `redis:7` | — | `6380:6379` | (`redisdata-full` full-stack) |
| `api` | build `apps/api/Dockerfile` | `PORT`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `CORS_ORIGIN` | `4000:4000` | — |
| `web` | build `apps/web/Dockerfile` | `VITE_API_URL` (build arg) | `5173:80` | — |

Infra-only `npm run db:up` = `docker compose up -d postgres redis`. `npm run db:down` = `docker compose down`.

## Prisma

- `schema.prisma`: `provider="postgresql"`, `url=env("DATABASE_URL")`. `generator client { provider="prisma-client-js" }`.
- `npx prisma generate`, `npx prisma migrate dev` (dev), `npx prisma migrate deploy` (prod), `npx prisma db push` (local throwaway), `npx tsx prisma/seed.ts`.
- `PRISMA_*` engine envs not customized. Stop dev servers before `generate` on Windows.

## Auth

JWT HS256 `{userId}`, 30d. Web stores `token` in `localStorage` (`zustand` + `localStorage`), sends as `socket.handshake.auth.token`. `io.use` verifies. Reconnect re-uses token. No refresh. `connectSocket` re-`connect()`s on token change.

## Tunables in code (not env)

`SEAT_COUNT=8`; stage initial ambient `slot=4`; `promoteNext` seat `i>0`; message cooldown `isVip?200:600`; `message` ≤500; `nickname` ≥2; `password` ≥6; `bio` ≤240; `rules` ≤500; `pinnedMessage` ≤200; `channel name` ≥3; `description` ≤240; `banner` ≤200; `message list` ≤120 (default 80); `take 5/6/12/25`; notifications `slice(0,20)`; `CHARMS` (6); `EXPERIENCES` (4); `mission categories` (4); `REACTIONS` (8); VIP `cost` 1000/5000; `reputationPoints +cost/2`; `gift rep +max(1,floor(price/2))`; `level=floor(rep/1000)+1`; `micQueuePosition` vip 1 / free 100; bcrypt rounds 10; `credits` start 1000; `reqId` timeout web 10s; socket reconnect 500/4000ms.

## `.env` handling in `scripts/setup.mjs`

Creates `apps/api/.env` from `.env.example` if absent; rewrites `JWT_SECRET=<random 32-byte hex>`; never overwrites an existing `.env`. `apps/web/.env` not created (optional).

## Secrets hygiene

No secrets committed. `.env`, `.env.local`, `.env.*.local`, `apps/api/.env`, `apps/web/.env`, root `.env`, `node_modules`, `dist`, `*.tsbuildinfo`, `.git` ignored. `.env.example`/`.env.*.example` allowed. `apps/api/.env.example` has `JWT_SECRET=dev-secret-change-me` **placeholder**. HOWL stores only bcrypt `passwordHash`. See DEPLOYMENT §9.
