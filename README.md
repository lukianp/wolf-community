# HOWL

**Find your pack.** A self-hosted, realtime **voice-community platform**.

HOWL gives people persistent channels, a live stage for voice-style hangouts, chat,
reactions, gifting, missions, a credits economy, leaderboards, events, games,
VIP tiers (including **VIP features inside channels**), profiles, notifications,
and English + Arabic with right-to-left support — in a dark, premium UI.

HOWL is an **original, clean-room implementation**. It contains no third-party
source code, no copied identifiers, no proprietary assets, and **no reference to
any source product**; every line, schema, word, and pixel here was authored for
this project. There is no affiliation with any other company or service. See
[docs/HOW-IT-WAS-BUILT.md](docs/HOW-IT-WAS-BUILT.md).

- **License:** MIT (see [LICENSE](LICENSE))
- **App name:** HOWL · tagline **“Find your pack.”**
- **Runs locally:** Node + Postgres + Redis. No external services required.

---

## Table of contents

- [What you get](#what-you-get)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Deploy / run it — easiest first](#deploy--run-it--easiest-first)
  - [Option A — one command, full stack, Docker](#option-a--one-command-full-stack-docker)
  - [Option B — one command, local dev setup script](#option-b--one-command-local-dev-setup-script)
  - [Option C — manual local dev](#option-c--manual-local-dev)
  - [Option D — production, self-hosted](#option-d--production-self-hosted)
- [Demo data](#demo-data)
- [Configuration](#configuration)
- [npm scripts](#npm-scripts)
- [Verify it works](#verify-it-works)
- [Documentation](#documentation)
- [Development](#development)
- [Honest scope (what’s demo-grade)](#honest-scope-whats-demo-grade)
- [Clean-room statement](#clean-room-statement)

---

## What you get

**Realtime core**
- Persistent **channels** with owner, category, cover art, tags, language, rules, pinned message, VIP gating.
- **Live stage**: 8 seats, host + audience, mic queue, **VIP priority queue**, ambient fills, host promote/remove, mute, speaking indicator, raise-hand, presence.
- **Chat** with rate limiting (VIP faster), 500-char limit, gift messages, `@`-free plain text.
- **Reactions**: ❤️ 🔥 😂 👏 🎉 😮 💯 🌹 floating live.
- **Presence**: global online + per-channel online + online dots.

**Community**
- **Follows** (follower/following + counts + notifications).
- **Contacts** + suggestions.
- **Profiles**: nickname, bio, avatar, level, reputation, credits, VIP badge, equipped cosmetics, counts, recent gifts, owned channels.
- **Search**: channels + users + events (Ctrl/⌘ + K palette).

**Economy**
- **Credits**: start with 1000; earn; spend.
- **Gifting**: 6 gifts (Rose/Heart/Star/Diamond/Crown/Rocket) with rarity + price; live `gift new`; notification; leaderboards (top gifters/receivers, weekly); recent feed; optional **gift message in chat**.
- **Missions**: 8 seeded missions across Daily / Challenges / VIP; auto-progress from real activity; claim → reputation; **daily streak**; summary.
- **Store**: spend credits on cosmetics/frames/mic/badges/themes; **credit packages** (`priceUsd` recorded; **no real payment processing**); level gate; equip one per kind.
- **Charms**: inventory; equip charm + frame; shop.
- **StarGifts**: gift catalog, gift-of-the-week, rarity filter, live feed, leaderboards.
- **Levels**: `level = floor(reputationPoints / 1000) + 1`.

**VIP-in-channels** *(headline feature)*
- Tiers `free` / `vip` / `premium`; upgrade by spending credits.
- **VIP-only channels**; **VIP lounge** (posting restricted to VIP); VIP creation gating.
- VIP stage priority + faster chat; VIP-only **channel KPIs**; verified/premium channel badge.
- See [docs/FEATURES.md → VIP in channels](docs/FEATURES.md).

**More**
- **Events**: scheduled/live events with host + channel; join → join channel; countdown.
- **Gaming**: 4 games shell (demo; no engine); **local** table chat; honest demo labels.
- **Admin**: platform stats + **announcement banner** (live `banner update`). (No admin role check — see honest scope.)
- **i18n**: EN + AR, RTL; `dir`/`lang` on `<html>`.
- **Design system**: dark premium, violet/fuchsia + gold VIP + pink Premium, glass panels, gradients, animations, mobile + desktop shell, reduced-motion.
- **A11y-ish**: keyboard palette, focusable, responsive.

---

## Tech stack

| Layer | Choice |
|---|---|
| Monorepo | npm workspaces (`apps/*`, `packages/*`) |
| Web | **React 18** + **Vite 5** + **React Router 6** + **Tailwind 3** + **zustand** + **socket.io-client** |
| API | **Fastify 5** + **Socket.IO 4** + **Prisma 5** + **PostgreSQL 16** + **Redis 7** (presence-ready) + **JWT** (HS256) + **bcrypt** + **zod** |
| Shared | `packages/shared` (TypeScript types + `VIP_PERKS` constant; not yet imported by apps) |
| Realtime | Socket.IO `request`/`response` + server-pushed events |
| i18n | built-in `i18n.tsx`, EN/AR, RTL |
| Types | strict TypeScript; `npx tsc` clean on web + api |

---

## Repository layout

```
howl/                          (repo root; folder name "wolf-community")
├─ apps/
│  ├─ api/                     Fastify + Socket.IO + Prisma server
│  │  ├─ src/
│  │  │  ├─ index.ts           HTTP server, /health, CORS, attach Socket.IO
│  │  │  ├─ socket.ts          ALL realtime commands + pushed events (source of truth)
│  │  │  ├─ auth.ts            bcrypt + JWT (30d) + toUserDto
│  │  │  ├─ db.ts              Prisma client
│  │  │  └─ env.ts             env loading (dotenv)
│  │  ├─ prisma/
│  │  │  ├─ schema.prisma      data model
│  │  │  ├─ seed.ts            demo data
│  │  │  └─ migrations/        committed SQL migrations
│  │  ├─ Dockerfile
│  │  └─ .env.example
│  └─ web/                     React + Vite SPA
│     ├─ src/
│     │  ├─ App.tsx            routes; wraps everything in <Shell/>; hydrates user
│     │  ├─ socket.ts          connectSocket / request / on / emit (10s timeout)
│     │  ├─ store.ts           zustand: auth, presence, notifications
│     │  ├─ i18n.tsx           EN/AR dictionary, dir/lang, RTL
│     │  ├─ index.css          design system (panels, buttons, badges, animations…)
│     │  ├─ components/        Shell, Avatar, Badge, Modal, GiftPicker, SearchPalette, …
│     │  ├─ pages/             Discover, Channel, CreateChannel, … (17 pages)
│     │  └─ lib/               types, format, covers
│     ├─ nginx.conf
│     ├─ Dockerfile
│     └─ .env.example
├─ packages/shared/            shared TS types + VIP_PERKS
├─ scripts/
│  ├─ setup.mjs                one-command local setup
│  └─ smoke.mjs                46-check socket smoke test
├─ docker-compose.yml          infra only: Postgres (5433) + Redis (6380)
├─ docker-compose.full.yml     FULL stack: + api + web, one command
├─ LICENSE                     MIT
├─ README.md
└─ docs/                       full documentation (see below)
```

---

## Deploy / run it — easiest first

### Prerequisites
- **Docker + Docker Compose** (for Postgres/Redis and/or full-stack Docker), **or** local PostgreSQL 16 + Redis 7.
- For non-Docker app runs: **Node.js 18+** (tested on Node 20). `npm` ships with Node.

### Option A — one command, full stack, Docker

No Node needed on the host; everything runs in containers.

```bash
git clone <your-repo-url> wolf-community
cd wolf-community
docker compose -f docker-compose.full.yml up --build
```

Then, **once**, seed demo data:

```bash
docker compose -f docker-compose.full.yml exec api npx tsx prisma/seed.ts
```

Open:
- **Web:** http://localhost:5173
- **API:** http://localhost:4000 (Socket.IO at `/socket.io`; `GET /health` → `{"ok":true}`)

Migrations run automatically inside the `api` container (`prisma migrate deploy`). Stop with `Ctrl-C` / `docker compose -f docker-compose.full.yml down`. Data persists in named volumes. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Option B — one command, local dev setup script

```bash
git clone <your-repo-url> wolf-community
cd wolf-community
npm run setup        # or: node scripts/setup.mjs
npm run dev
```

`npm run setup` checks Node, `npm ci`, creates `apps/api/.env` (random `JWT_SECRET`), starts Postgres+Redis in Docker, generates Prisma, applies migrations, **seeds demo data**, prints next steps. Then `npm run dev` → web `http://localhost:5173`, api `http://localhost:4000`.

### Option C — manual local dev

```bash
git clone <your-repo-url> wolf-community
cd wolf-community
npm ci

# 1) databases (Docker) — or point env at your own Postgres/Redis
docker compose up -d postgres redis            # Postgres :5433, Redis :6380

# 2) api env
cp apps/api/.env.example apps/api/.env         # edit DATABASE_URL / REDIS_URL / JWT_SECRET

# 3) Prisma
npm run db:migrate                             # prisma migrate dev   (or: prisma db push)
npm run db:seed                                # npx tsx prisma/seed.ts inside apps/api

# 4) run
npm run dev                                    # api :4000 + web :5173 concurrently
```

- api alone: `npm run dev:api` · web alone: `npm run dev:web`
- **web** reads `VITE_API_URL` (default `http://localhost:4000`); set in `apps/web/.env` (see `apps/web/.env.example`). Vite reads it at startup.
- **api** reads `apps/api/.env` (dotenv). Required: `DATABASE_URL`. Secrets: `JWT_SECRET` (default `dev-secret-change-me` — **change in production**).

### Option D — production, self-hosted

Full notes, env, TLS/reverse-proxy, backups, upgrades, scaling, troubleshooting: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**. Short version: use `docker-compose.full.yml`, set a strong `JWT_SECRET`, set `CORS_ORIGIN` to your web origin, set `VITE_API_URL` to your public API origin, don’t seed in production (or seed once on a fresh DB), persist `pgdata`, run `prisma migrate deploy`, `npm run build`, serve `apps/web/dist` (SPA fallback), `node dist/index.js` for api.

---

## Demo data

`npm run db:seed` (`npx tsx apps/api/prisma/seed.ts`, or `apps/api` → `npx tsx prisma/seed.ts`) **wipes and reseeds** a local database with **10 users**, **10 channels**, memberships, **8 missions**, **8 store products**, **4 credit packages**, **6 events**, **42 messages**, **18 follows**, **20 gifts**, and an admin **banner**. Re-runnable.

**Password for every seeded user:** `password123`. Pick one:

| Email | Nickname | Tier | Notes |
|---|---|---|---|
| `alice@wolf.local` | Alice | free | everyday user |
| `vip@wolf.local` | VIP_Viper | vip | VIP; hosts VIP lounge |
| `premium@wolf.local` | PremiumPete | premium | highest tier |
| `luna@wolf.local` | Luna | vip | singer; stage |
| `omar@wolf.local`, `sara@wolf.local`, `kareem@wolf.local`, `noor@wolf.local`, `zayd@wolf.local`, `layla@wolf.local` | … | mixed | `noor@wolf.local` is a community moderator (channel role) |

**Seeded channels:** `ch-general`, `ch-vip`, `ch-vip-stage`, `ch-free-stage`, `ch-gaming`, `ch-late-night`, `ch-arabic`, `ch-tech`, `ch-music`, `ch-football`.

---

## Configuration

`apps/api/.env` (copy `apps/api/.env.example`; `.env` is gitignored):

```dotenv
PORT=4000
DATABASE_URL=postgresql://wolf:wolf@localhost:5433/wolf
REDIS_URL=redis://localhost:6380
JWT_SECRET=dev-secret-change-me        # change in production
CORS_ORIGIN=http://localhost:5173      # your web origin
```

`apps/web/.env` (optional; `apps/web/.env.example`):

```dotenv
VITE_API_URL=http://localhost:4000     # build-time; your public API origin in prod
```

Infra (`docker-compose.yml`): Postgres `wolf/wolf` db `wolf` host **5433**→5432; Redis host **6380**→6379. Details: [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

---

## npm scripts

Root:

| Script | Does |
|---|---|
| `npm run setup` | one-command local setup (`scripts/setup.mjs`) |
| `npm run dev` | api + web concurrently |
| `npm run dev:api` / `npm run dev:web` | one side |
| `npm run build` | api (`tsc`) then web (`tsc -b && vite build`) |
| `npm start` | run built api (`node dist/index.js`) |
| `npm run db:up` / `npm run db:down` | docker infra up/down |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:seed` | seed demo data |
| `node scripts/smoke.mjs` | 46-check socket smoke test (needs api + seeded db) |

api (`apps/api`): `dev` `build` `start` `typecheck` `db:migrate` `db:seed` `db:generate`.
web (`apps/web`): `dev` `build` `preview` `typecheck`.

---

## Verify it works

```bash
# API clean:
npm --workspace apps/api run typecheck
# Web clean:
npm --workspace apps/web run typecheck
# Full build:
npm run build
# Live socket smoke (46 checks; needs api + Postgres + Redis + seeded db):
node scripts/smoke.mjs        # expect "46/46 passed"
# Health:
curl http://localhost:4000/health   # {"ok":true}
```

---

## Documentation

Full, standalone docs in **`docs/`** (nothing here references any source product):

| Doc | Contents |
|---|---|
| [GETTING-STARTED.md](docs/GETTING-STARTED.md) | prerequisites, install, run, verify, demo logins, FAQ |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | **easiest deploy**, Docker full stack, manual, env, migrations, seeding, reverse proxy/TLS, secrets, health, backups, upgrades, production checklist, troubleshooting, scaling, what’s demo-grade |
| [CONFIGURATION.md](docs/CONFIGURATION.md) | every env var, `.env`, CORS, secrets, Vite, infra, feature flags-as-constants |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | monorepo, request/realtime flow, auth, presence, stage, DB, Redis, concurrency, security posture |
| [HOW-IT-WAS-BUILT.md](docs/HOW-IT-WAS-BUILT.md) | **how it was built**, from scratch, clean-room, stack rationale, phases, economy/VIP design, verification, honest scope |
| [FEATURES.md](docs/FEATURES.md) | **how the site works** — every page/route, user flows, VIP-in-channels, economy, stage, i18n, design, admin |
| [SOCKET-API.md](docs/SOCKET-API.md) | **complete realtime API** — transport, auth, all **56 commands** + payloads + **9 server events** + types + examples |
| [DATA-MODEL.md](docs/DATA-MODEL.md) | Prisma schema, all models/fields/relations/indexes, seeds, derived values |
| [DEVELOPMENT.md](docs/DEVELOPMENT.md) | repo conventions, scripts, typecheck/build, smoke, adding a command/page, testing, honesty rules |

---

## Development

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). Quick: `npm run dev`, edit, `npm run typecheck`, `npm run build`, `node scripts/smoke.mjs`. Strict TypeScript; shared types in `apps/web/src/lib/types.ts`; `@wolf/shared` package present.

---

## Honest scope (what’s demo-grade)

This is a complete, working **demo-grade** application, not a hardened production SaaS. Being explicit:

- **No real voice audio.** The “stage” is a realtime *voice-room state machine* (seats, queue, mute, speaking, hand, promote) over Socket.IO; it does **not** carry audio. No WebRTC/SFU, no recording. “Speaking” is a flag the client sets; it’s not driven by a real mic VAD. This keeps the repo self-contained.
- **No real payments.** “Credit packages” record `priceUsd` but **no Stripe/checkout/billing**; buying a package just grants credits. VIP upgrade spends in-app credits. Demo.
- **No OAuth / email verification / password reset.** Email + bcrypt password + JWT only. Demo.
- **No game engine.** `/gaming` lists games with metadata; `experience build` returns `launchUrl: null`; per-game chat on the Gaming page is **local-only** and labelled demo. Prizes are display copy.
- **Admin has no role check.** `/admin` + `admin stats` + `admin dashboard update message` require only an authenticated session. `ChannelMember.role` (`owner`/`member`/`moderator`) is stored but **not** consulted for permissions. Add RBAC before real use.
- **In-memory realtime state.** Presence + stage are in-process `Map`s. **Single-process** API. Redis is wired but not used for fan-out; running multiple API replicas would not share presence/stage. Restart clears presence/stage (stage rebuilds from DB).
- **Rate limiting** is a simple per-user in-memory message cooldown (VIP 200 ms / free 600 ms). No global throttling.
- **Seeded `.local` accounts** are local demo data with `password123`, not real identities. `.env` and secrets are gitignored. No secrets in the repo.
- **`packages/shared`** is a shared types package; its `VIP_PERKS` constant is **not** read by the server — server-enforced VIP rules are listed in FEATURES/SOCKET-API.
- Notifications are derived (gifts + follows + banner); no notifications table. Nothing is persisted for reactions.

Honest verification: strict `tsc` clean on web + api; `vite build` succeeds; **`scripts/smoke.mjs` 46/46** on a freshly seeded DB; a socket connection race was found and fixed. UI was verified by typecheck + build + live socket smoke, **not** an automated browser walk.

---

## Clean-room statement

HOWL is an **original, clean-room** implementation. It contains **no source code, no proprietary identifiers, no assets, no copy, and no trademarks from any third-party or source product**, and these docs **do not reference any source product**. No reverse-engineering artifacts are included. The name “HOWL” and tagline “Find your pack.” are original. All gift names, copy, seed data, design, and code are authored for this project. No affiliation with, or endorsement by, any other company or service. Licensed MIT.
