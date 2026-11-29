# Getting started

Everything you need to run HOWL locally. If you just want it running fast, jump to [One command](#one-command).

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| **Node.js** | **18+** (tested on 20) | includes `npm`. `node --version`. |
| **Docker + Docker Compose** | any recent | for Postgres 16 + Redis 7. **Or** install Postgres 16 + Redis 7 yourself. |
| **PostgreSQL** | 16 | if not using Docker; reachable via `DATABASE_URL`. |
| **Redis** | 7 | if not using Docker; reachable via `REDIS_URL`. (Presence/stage are in-memory today; Redis is wired but optional at runtime, still required to start.) |
| **Git** | any | to clone. |

No paid services. No API keys. No internet needed at runtime once dependencies are installed.

## One command

```bash
git clone <your-repo-url> wolf-community
cd wolf-community
npm run setup      # node scripts/setup.mjs
npm run dev
```

`npm run setup` does: check Node ≥ 18 → `npm ci` → create `apps/api/.env` with a **random `JWT_SECRET`** → `docker compose up -d postgres redis` → `prisma generate` → `prisma migrate deploy` (with retry) → **`npm run db:seed`** → print next steps. It does **not** start dev servers.

- Web: **http://localhost:5173**
- API: **http://localhost:4000** (Socket.IO `/socket.io`; `GET /health` → `{"ok":true}`)

### Even simpler: full-stack Docker

```bash
docker compose -f docker-compose.full.yml up --build
docker compose -f docker-compose.full.yml exec api npx tsx prisma/seed.ts   # once
```

Open http://localhost:5173. No host Node required. See [DEPLOYMENT.md](DEPLOYMENT.md).

## Manual steps

```bash
git clone <your-repo-url> wolf-community
cd wolf-community
npm ci

docker compose up -d postgres redis         # Postgres :5433, Redis :6380
cp apps/api/.env.example apps/api/.env      # then edit JWT_SECRET etc.

# Prisma
npm run db:migrate                          # prisma migrate dev   (or: npx prisma db push in apps/api)
npm run db:seed                             # demo data

npm run dev                                 # api :4000 + web :5173
```

- Stop infra: `docker compose down`. Reset DB: `docker compose down -v` (deletes volume) then re-`up` + migrate + seed.
- Prisma `generate` may fail on Windows with `EPERM … query_engine-windows.dll.node` if a dev server is running; stop the api/web processes first.

## What `apps/api/.env` needs

```dotenv
PORT=4000
DATABASE_URL=postgresql://wolf:wolf@localhost:5433/wolf
REDIS_URL=redis://localhost:6380
JWT_SECRET=dev-secret-change-me     # change in production
CORS_ORIGIN=http://localhost:5173   # your web origin
```

`.env` is gitignored. `apps/web` uses `VITE_API_URL` (default `http://localhost:4000`), read at build time. See [CONFIGURATION.md](CONFIGURATION.md).

## Demo logins

Password **`password123`** for all:

`alice@wolf.local` (free) · `vip@wolf.local` (vip) · `premium@wolf.local` (premium) · `luna@wolf.local` · `omar@wolf.local` · `sara@wolf.local` · `kareem@wolf.local` · `noor@wolf.local` · `zayd@wolf.local` · `layla@wolf.local`.

Seeded channels: `ch-general`, `ch-vip`, `ch-vip-stage`, `ch-free-stage`, `ch-gaming`, `ch-late-night`, `ch-arabic`, `ch-tech`, `ch-music`, `ch-football`.

## Verify

```bash
npm --workspace apps/api run typecheck   # tsc --noEmit
npm --workspace apps/web  run typecheck
npm run build                            # api + web
node scripts/smoke.mjs                   # 46/46 on a seeded db
curl http://localhost:4000/health
```

## Using it

1. Open http://localhost:5173 → redirects to **/discover**.
2. Log in with a demo account or **register** (`/register`; nickname ≥ 2, password ≥ 6, unique email; new users get 1000 credits).
3. Browse channels, open a channel `/g/:id`, **join**, chat, react, **join the stage**, send gifts.
4. **VIP**: `/vip` → upgrade (spends credits); VIP-only channels unlock; see [FEATURES.md](FEATURES.md).
5. Language: toggle **EN/AR** in the header (RTL applies).
6. Admin: `/admin` (any signed-in user; demo-grade).

## FAQ

**Ports already in use?** Change `PORT` (api) and Vite port; update `CORS_ORIGIN` + `VITE_API_URL`. Infra ports `5433`/`6380` are chosen to avoid clashing with a local Postgres `5432` / Redis `6379`.
**Prisma can’t reach DB?** Check `DATABASE_URL`, that Postgres is up (`pg_isready`), container port `5433→5432`. Re-run `npx prisma migrate deploy`.
**Web can’t reach API?** `VITE_API_URL`, CORS `CORS_ORIGIN`, that api is on `:4000`, hard-refresh. Web-only build doesn’t need the api to *build*, only to run.
**Reset everything?** `docker compose down -v`, `npm run db:up`, `npm run db:migrate`, `npm run db:seed`.
**Not a git repo / no hooks?** HOWL ships no git hooks; CI not included.

Next: [DEPLOYMENT.md](DEPLOYMENT.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [SOCKET-API.md](SOCKET-API.md).
