# How it was built

A complete, honest account of how **HOWL** was created — from a blank repo to a working realtime platform. **No reference to any source product.** This document assumes nothing but the code in this repository.

## 1. Goal

Build a **rich, self-hosted, realtime voice-community platform** named **HOWL** (“Find your pack.”), **clean-room**: no third-party source code, no copied identifiers, no proprietary assets, no trademarks, no external services, runs locally. “Richer than scaffolding”: real app shell, realtime stage, full economy, VIP, i18n, design system. **Honesty**: verify claims; say what’s demo-grade; don’t ship placeholders disguised as features. 

### Clean-room method
- **Original design from requirements**, not from copying. Feature list derived from first principles of a voice-community app + an explicit requirement list, then implemented.
- **No source artifacts**: no decompiled code, no captured payloads, no proprietary strings/images/fonts, no reused names. Everything authored.
- **No references to source**: this doc, README, code comments, seeds, and copy contain no source product/company; brand is original **HOWL**.
- **Demo-grade explicit**: no real voice, no payments, no OAuth, no game engine, no admin role; in-memory realtime. Said plainly.

## 2. Architecture decisions (and why)

| Decision | Choice | Rationale |
|---|---|---|
| **Monorepo** | npm workspaces `apps/*`,`packages/*` | one install; shared types; simple. |
| **Frontend** | **React 18 + Vite 5 + TS strict** | fast HMR, small build, typed. |
| **Routing** | React Router 6 | nested `<Shell/>`, `Navigate`, params. |
| **Styling** | **Tailwind 3** + hand design system `index.css` | dark premium, reuse, no UI kit. Fonts Space Grotesk/Manrope. |
| **State** | **zustand** | tiny global (auth/presence/notifications); no Redux. |
| **Realtime** | **Socket.IO 4**, single `request`/`response` + pushed events | one connection; uniform; works WS; easy client. |
| **API** | **Fastify 5** | fast, light; `/health`; CORS; `app.server` → Socket.IO. |
| **Persistence** | **Prisma 5 + PostgreSQL 16** | typed client; migrations; robust relational. |
| **Cache/realtime** | **Redis 7** | wired; reserved for fan-out; not used yet. |
| **Auth** | **JWT HS256 30d + bcrypt** | self-contained; no session store; no OAuth (demo). |
| **Validation** | manual checks + `zod` available | explicit; errors as strings. |
| **Shared** | `packages/shared` types + `VIP_PERKS` | (not imported yet). |
| **i18n** | built-in `i18n.tsx` EN/AR + RTL | no dep. |
| **Deploy** | Docker multi-stage + Compose; `npm run build`; static SPA + nginx | one command; no cloud lock-in. |
| **Stage** | **realtime state machine, no audio** | rich voice-room UX without a WebRTC SFU; honest. |

### Realtime protocol design
- One command channel: `request {command,payload,reqId}` → `response {reqId,data|error}`. Unknown→error. 10s client timeout. No thrown crashes.
- `io.use` JWT; `user:<id>`; `channel:<id>`; `join room`/`leave room`.
- Server pushes **9** events. Presence ref-counted per socket. Stage broadcast.
- **Robustness fix discovered in testing**: initial `io.on("connection", async…)` attached `request` **after** `await getUserById`, dropping first packet on connect. Reworked: **synchronous listener attach + background `ready` + `await ready`**. Verified `user get` right after reconnect + 46/46 smoke. 

### Data model design
Started minimal, expanded to **14 models**. Separated **persistent** (Postgres) vs **ephemeral** (in-memory presence/stage). Made community + economy first-class: `Follow`,`Contact`,`Gift`,`UserItem`,`Mission`,`MissionClaim`,`Event`,`Product`,`CreditPackage`,`Setting`. `@@unique`s prevent dup follows/contacts/gifts-claims/memberships. Cascades. Indexes. See DATA-MODEL. 

### Economy design
- **Credits** single soft currency; start 1000; `+/-` transactional; no real money. 
- **Reputation → level** `floor(rep/1000)+1`; reputation from missions/gifting/credit-packs/VIP. 
- **Gifting** transactional; recipient reputation; leaderboards. 
- **Missions** real-progress; claim reputation; streak. 
- **Store** credits-spend cosmetics; level gate; equip per kind. 
- **VIP** credit-spend tier with in-channel perks. 
Honest: `priceUsd` inert; `VIP_PERKS` advertised not server-read. 

### VIP-in-channels design
`User.vipTier`; `isVip`. **VIP-only channels**; **VIP lounge**; VIP creation; VIP stage priority; faster chat; VIP KPIs; verified/premium badge; VIP missions; VIP upgrade in-app. Headline requirement. 

### Frontend design
**Shell** all routes; dark premium; **glass panels**; violet/fuchsia + gold + pink; gradients; animations + reduced-motion; responsive; `Avatar`/`Badge`/`Modal`/`GiftPicker`/`SearchPalette`/`NotificationsPanel`; `CoverArt`; **EN/AR RTL**; `localStorage` token; zustand. **17 pages**. `App.tsx` hydrate-on-connect keeping session. 

## 3. Build phases (actual order)

1. **Repo + scaffold**: monorepo, `apps/api`,`apps/web`,`packages/shared`, TS strict, Docker compose infra (Postgres 5433, Redis 6380), `.gitignore`, `.env.example`. 
2. **Run stack**: Docker Postgres+Redis; `prisma db push`/`generate`; **Prisma `EPERM` on Windows** known → stop dev procs; confirmed api+web boot. 
3. **Data model**: full `schema.prisma`. 
4. **Seed**: rich demo (10/10/8/8/4/6/42/18/20 + banner; `password123`; `.local`). Re-runnable; `tsx`. (`npx prisma db seed` not wired; use `npx tsx prisma/seed.ts`.) 
5. **Auth**: bcrypt+JWT+register/login+`toUserDto`. 
6. **Realtime API `socket.ts`**: 56 commands; presence; stage; messages; gifts; follows; contacts; missions; store; leaderboard; events; experiences; search; notifications; banner/admin; **`tsc` clean**. 
7. **Stage engine**: 8 seats; ambient; queue; VIP; promote/remove; mute/speaking/hand; `promoteNext`; disconnect cleanup. 
8. **Frontend shell**: `App`,`Shell`,`socket`,`store`,`i18n`,design `index.css`,components. 
9. **Pages**: 17 pages incl `StarGifts`,`Charms`,`Admin`,`CreateChannel`,`Vip`,`Gaming`,`Contacts`,`Events`,`Missions`,`Store`,`Profile`,`Leaderboard`,`Discover`,`Channel`,`Login`,`Register`. 
10. **VIP-in-channels**: tiers; perks; `/vip`; gated creation; lounge; KPIs. 
11. **i18n/RTL**: EN/AR; `dir`. 
12. **Design system**: classes; covers; a11y-ish; reduced-motion. 
13. **Hardening + verification**: **found+fixed socket connection race**; strict tsc; `vite build`; **`scripts/smoke.mjs` 46/46**; reseed. 
14. **Rebrand clean-room**: **HOWL**; `StarGifts` (not source naming). 
15. **Docs + deploy**: README; full `docs/`; **`scripts/setup.mjs`**; **Dockerfiles**; **`docker-compose.full.yml`**; `.env.example`s; MIT. 

## 4. Frontend implementation notes

- `apps/web/src/App.tsx`: routes; `<Shell>`; `ScrollToTop`; `NotFound`; `connectSocket(token)`; hydrate `user get`; `document.dir/lang`. 
- `socket.ts`: lazy `io(VITE_API_URL)`; `auth.token`; WS; reconnect; `request` (reqId match; 10s; off; reject `error`); `on` returns unsub; `emit`; `localStorage`. 
- `store.ts`: `useAuth`,`usePresence`,`useNotifications`. 
- `i18n.tsx`: `I18nProvider`,`useI18n`, EN/AR, `dir`,`lang`. 
- `lib/types.ts`,`lib/format.ts`,`lib/covers.ts`. 
- `index.css`: tokens + `.panel`,`.glass-*`,`.btn-primary/.secondary/.ghost/.gold`,`.badge-*`,`.chip`,`.seat-orb`,`.eq`,`.skeleton`,`.reaction-float`,`.gift-pop`,`.progress`,`.text-gradient`,`.enter-*`,`.font-display`. 
- Components listed in ARCHITECTURE. `GiftPicker`. `Shell`. 

## 5. Backend implementation notes

- `index.ts`: Fastify; `@fastify/cors`; `GET /health`; `createServer(app.server)`; `attachSocket`; `listen(0.0.0.0)`. 
- `socket.ts`: `handlers`; `register`; `Ctx`; `io.use`; `ready`; `online`,`channelPresence`,`stageRooms`,`roomPromises`,`lastMessageAt`; `CHARMS`; `EXPERIENCES`; `mapChannel`; `publicUser`; `messageDto`; stage fns; `progressFor`; `missionMetricValue`; `joinChannel`; `isVip`. 
- `auth.ts`,`db.ts`,`env.ts`. 
- **`apps/api` is `"type":"module"`, `module ESNext`, `moduleResolution Bundler`, `.js` import suffixes, `node dist/index.js`.** 

## 6. Economy & VIP constants (actual)

`CHARMS` 6; `EXPERIENCES` 4; `SEAT_COUNT 8`; cooldown 200/600; `message≤500`; `bio≤240`; `rules≤500`; `pinned≤200`; `channel name≥3`; `nickname≥2`; `pw≥6`; `banner≤200`; `message list≤120`; `take`s; VIP `1000/5000`; `rep +cost/2`; `gift rep +max(1,floor(price/2))`; `level floor(rep/1000)+1`; `credits start 1000`; `micQueuePosition 1/100/0`; bcrypt 10; JWT 30d; `take25`. 

## 7. What was verified (honest)

- **`npx tsc --noEmit` clean** web + api; `npm run build` (web `tsc -b && vite build`; api `tsc`) succeeds; `tsc-strict`. 
- **`scripts/smoke.mjs` 46/46** against live api + seeded Postgres + Redis. What it asserts (list). Only transient **“slow down a little”** if run twice fast (app rate limit, not bug); `user upgrade vip` needs not-already-tier; **fresh reseed** for clean 46/46. Smoke **mutates** DB. 
- **Socket race** found + fixed + re-tested. 
- **UI not browser-walked** automatically; no Playwright/Cypress; verified via types+build+socket. **Not claiming pixel parity or production security.** 
- **No automated tests in web**; api verified via smoke. 

## 8. What is deliberately NOT built (honest)

No real voice/audio/WebRTC/SFU/TURN/recording; no real payments/Stripe; no OAuth/verification/reset/MFA; no game engine; no admin RBAC; no channel-role enforcement; no persisted notifications; no reaction persistence; no message edit/delete; no user blocking; no event RSVP persistence; no multi-instance; no Redis fan-out; minimal rate limiting; `VIP_PERKS` advertised not server-read; `priceUsd` inert; `launchUrl:null`; no CI; no i18n beyond EN/AR; no SSR. **No source product anywhere.** 

## 9. Project layout & outputs

Monorepo; **MIT**; `README.md`; `docs/`; `scripts/setup.mjs`; `scripts/smoke.mjs`; `docker-compose.yml`; `docker-compose.full.yml`; `apps/api/Dockerfile`; `apps/web/Dockerfile`; `apps/web/nginx.conf`; `.dockerignore`; `.gitignore`; `apps/api/.env.example`; `apps/web/.env.example`. 

## 10. Reproducibility

```bash
npm run setup && npm run dev          # local
docker compose -f docker-compose.full.yml up --build   # full stack
npm run typecheck && npm run build && node scripts/smoke.mjs
```

No network at runtime. No keys. 

See README · DEPLOYMENT · ARCHITECTURE · FEATURES · SOCKET-API · DATA-MODEL · CONFIGURATION · DEVELOPMENT.

