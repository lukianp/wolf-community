# Architecture

How HOWL is put together. No third-party source; original design.

## 1. Shape

```
┌──────────────────────────────────────────────────────────────────────┐
│  apps/web  React 18 + Vite 5 SPA (Tailwind, zustand, RR6, Socket.IO)  │
│   - <Shell/> app frame; 17 pages; design system; i18n EN/AR + RTL     │
└───────────────▲──────────────────────────────────────────────────────┘
                │  Socket.IO (single WS; request/response + events)
                │  VITE_API_URL ; JWT in socket.handshake.auth.token
┌───────────────▼──────────────────────────────────────────────────────┐
│  apps/api  Fastify 5 + Socket.IO 4  (single Node process)             │
│   - HTTP: /health, CORS                                               │
│   - io.use auth; attachSocket(httpServer)                            │
│   - 56 registered commands; in-memory presence + stage                │
│   - Prisma 5 → PostgreSQL 16 ; redis client → Redis 7                 │
└───────────▲──────────────────────────────▲───────────────────────────┘
            │                              │
   ┌────────▼────────┐           ┌──────────▼─────────┐
   │ PostgreSQL 16   │           │ Redis 7            │  (connected; unused today)
   └─────────────────┘           └────────────────────┘
```

Monorepo npm workspaces: `apps/api` (`@wolf/api`), `apps/web` (`@wolf/web`), `packages/shared` (`@wolf/shared`, types + `VIP_PERKS`, currently not imported). Shared app types live in `apps/web/src/lib/types.ts`. Prisma schema is source of truth for persistence.

## 2. Processes

- **api**: one Fastify server; `createServer(app.server)`; `attachSocket(app.server)`; Socket.IO `path:"/socket.io"`, `cors.origin:"*"`. `app.listen(0.0.0.0:PORT)`. `GET /health`. `CORS` `origin:env.corsOrigin`. No routes other than `/health` + Socket.IO. `main()` exits on error.
- **web**: Vite dev `:5173`; production static `apps/web/dist` + SPA fallback; nginx in Docker. Reads `VITE_API_URL`. No SSR.
- **Database**: Postgres via Prisma; `@prisma/client`; `migrate`. 
- **Redis**: `redis.createClient(url).connect()`; `ping`. Not used for state yet.

## 3. Request / realtime flow

### Connection
1. Browser `connectSocket(token)` → `io(URL,{auth:{token},transports:["websocket"],reconnectionDelay:500,reconnectionDelayMax:4000})`.
2. `io.use` reads `socket.handshake.auth.token`, `verifyToken` (HS256, `JWT_SECRET`, 30d) → `(socket).userId`. Invalid/absent → `null` (still connected; many commands then `unauthenticated`).
3. On `connection`, **listeners are attached synchronously**. User resolution runs in background `ready` promise; `ctx = {userId,socket,user}`; `(socket).data.channels=Set`. `ready` joins `user:<id>`, `addOnline`, `emitGlobalPresence`. **Every `request`/`join room`/`leave room` handler `await ready`.** *(Fixes first-packet-on-connect drop.)*
4. `App.tsx` re-`connectSocket(token)`, hydrates `user get` once `connected` (or on `connect`), **keeps stored session on transient error**; `connectSocket` re-`connect()`s on token change; token in `localStorage`.

### Command
Client `request<T>(command,payload)`:
- `reqId = r<n>`; emit `request {command,payload,reqId}`; promise; **10s timeout**; match `response.reqId`; `off`; `msg.error`→reject else `resolve(msg.data)`.
Server `socket.on("request", …)`:
- `handlers[command]`; unknown → `response {reqId,error:"unknown command"}`; `try { await ready; data=await fn(ctx,payload); emit response {reqId,data} } catch(e){ emit response {reqId,error} }`. Errors are strings; no thrown crashes. Handlers never reject outward.

### Rooms
`join room <channelId>` / `leave room <channelId>`. `join room` → `channel:<id>`, `addChannelPresence`, `broadcastStage`. `leave room`/`disconnect` cleanup + `removeChannelPresence` + stage `removeFromStage` + `promoteNext`. `user:<id>` room for per-user `notification new`. `joinChannel` (DB) enforces VIP-only + creates member. Socket room membership is separate from DB `ChannelMember`.

### Pushed events (server→client)
`response`, `presence global`, `presence update`, `stage state`, `message new`, `reaction new`, `gift new`, `notification new`, `banner update`. See SOCKET-API. **Not persisted** (reactions, notifications, presence, stage runtime). `message new` also on `gift send`. `banner update` global.

## 4. Auth

`apps/api/src/auth.ts`: `bcrypt` (10) `passwordHash`; `jwt.sign({userId},JWT_SECRET,{expiresIn:"30d"})`; `verifyToken` returns null on any error; `toUserDto` strips `passwordHash`, returns `{id,email,nickname,avatarUrl,bio,vipTier,reputationPoints,level,credits,equippedCharm,equippedFrame,createdAt}`. Register creates `free`,1000 credits,`"New to the pack."`, lowercases+trims email, validates. **No role check** anywhere; `ChannelMember.role` stored not enforced; admin only `unauthenticated`. `user get` only for `ctx.userId`. `user get by id` redacts `email`/`credits` unless self.

## 5. Presence

- `online: Map<userId,{user,sockets}>` ref-counted per socket; `channelPresence: Map<channelId,Map<userId,{user,sockets}>>`. `PublicUser` (no email/credits). `emitGlobalPresence` `{count,users.slice(0,24)}`. `emitChannelPresence` `to(channel).emit("presence update",{channelId,count,users})`. `presence online` reads `online`. In-memory; reset on restart; single process. See SOCKET-API.

## 6. Stage (voice-room state machine — no audio)

Per channel `RoomState {channelId,ownerId,seats[8],queue[]}` in `stageRooms`. Build `ensureRoom` (owner seat 0 ambient; up to 3 ambient members seats 1–3; `roomPromises` dedup). `Seat {index,userId,nickname,vipTier,level,muted,speaking,handRaised,ambient,equippedCharm,equippedFrame}`. `QueueEntry {userId,nickname,vipTier,level,requestedAt}` + `position`. `stagePayload {channelId,ownerId,seats,queue,online}` + `stage state` broadcast. Logic (VIP priority, ambient displacement, `promoteNext` `i>0`, host `stage promote`/`remove`, `stage mute`/`speaking`/`hand`, `removeFromStage` on leave/disconnect) in SOCKET-API. **No WebRTC; `speaking` is a flag.** In-memory; rebuild from DB; single process.

## 7. Channels

`Channel` + `ChannelMember`. `joinChannel` VIP-only check, `micQueuePosition` vip1/free100. `mapChannel` shapes DTO. `channel list` non-VIP hides `isVipOnly`; `channel get`/`members`/`message list`/`message send` enforce VIP-only; `message send` also `vipLounge`; `channel kpis` VIP-only. Owner-only `channel update`. See FEATURES/SOCKET-API.

## 8. Messages

`Message {id,channelId,senderId,type,body,createdAt}`; `messageDto`. `type` `text`|`gift`. `message send` cooldown in-memory `lastMessageAt`. VIP-only/lounge. `message list` latest N reversed. No editing/deletion/persistence of reactions. `message new`. Rate `slow down a little`. 500 max.

## 9. Economy (persisted in Postgres)

- **Credits**: `User.credits`, start 1000; `+pack.credits`, `-price`, `-cost`, `+repBonus`; transactions for gifts + product purchase. Insufficient checks. **No payment processing.**
- **Reputation/level**: `User.reputationPoints`, `level`. `+m.reward`, `+cost/2`, `+max(1,floor(price/2))`, `+pack.repBonus`. `level=max(level,floor(rep/1000)+1)`. `levelFromRep`. 
- **Gifting**: `Gift`, `CHARMS`; `gift send` transaction; `gift new`+`message new`+`notification new`; leaderboard `groupBy`. See SOCKET-API.
- **Missions**: `Mission`, `MissionClaim`; metrics `messages/channels/gifts/reputation` from DB counts; `progressFor`; claim reward+level; `streak`. `@@unique([userId,missionId])`. VIP category.
- **Store**: `Product`, `CreditPackage`, `UserItem`. `store purchase product` transaction + `reputationLevelGate` + already-owned; `store purchase credits`. `user equip item` per-kind single equipped + `equippedCharm/Frame`. `kind`s. No real money.
- **Follows/Contacts**: `Follow`,`Contact` `@@unique`. `notification new`. 
- **Events**: `Event` + host + channel; `event join`. `attendees++`. No persistence of RSVP per user.
- **Notifications**: derived (gifts+follows+banner); `notification list`. No table. `notification new` pushed. 
- **Admin**: `Setting` `banner`. `admin stats`. No role. `banner update`.

## 10. Persistence (Prisma/Postgres)

See [DATA-MODEL.md](DATA-MODEL.md). Models: `User, Channel, ChannelMember, Message, Mission, MissionClaim, Product, CreditPackage, Follow, Contact, Gift, UserItem, Event, Setting`. CUIDs. `@updatedAt`. Cascades. Indexes. `Setting` key/value. Seeds. `MissionClaim`,`Follow`,`Contact`,`UserItem`,`ChannelMember` `@@unique`. 

## 11. Realtime rooms & multi-instance

Single process. Socket.IO default in-memory adapter. No Redis adapter. Presence/stage in-memory. To scale: Socket.IO Redis adapter + shared presence/stage + sticky sessions. Redis already a dependency. 

## 12. Security posture (honest)

Token auth; bcrypt; JWT; `unauthenticated`; VIP checks; owner checks for channel update; can't gift/self-follow; can't remove host; `unknown command`; `@fastify/cors`. **Gaps (demo):** admin no role; `ChannelMember.role` not enforced; Socket.IO `cors.origin:"*"`; no rate limit beyond message cooldown; no SSRF-safe avatar; no CSRF (token); no helmet; `JWT_SECRET` default; no email verification; no audit. See DEPLOYMENT §17. 

## 13. Frontend

`apps/web`: `main.tsx`; `App.tsx` routes under `<Shell/>`; `socket.ts`; `store.ts` (zustand `useAuth`,`usePresence`,`useNotifications`; `localStorage.token`); `i18n.tsx` EN/AR `dir/lang`, `useI18n`, dictionary; `index.css` design tokens + classes; `components/*`; `pages/*`; `lib/{types,format,covers}`; `VITE_API_URL`. `document.dir/lang`. `ScrollToTop`. `NotFound`. **No SSR, no tests in web.** 

## 14. Build

api `tsc -p tsconfig.json` → `dist` (`ES2022`,`ESNext`,`Bundler`,`strict`,`skipLibCheck`,`esModuleInterop`,`resolveJsonModule`,`types:[node]`,`rootDir:src`,`outDir:dist`,`include:[src]`); `node dist/index.js`. web `tsc -b && vite build` → `dist`. strict. `npx tsc` clean. `prisma generate`. Root `npm run build`. Docker. 

## 15. Scripts & Docker

Root `npm run setup|dev|dev:api|dev:web|build|start|db:up|db:down|db:migrate|db:seed`. api `dev|build|start|typecheck|db:migrate|db:seed|db:generate`. web `dev|build|preview|typecheck`. `scripts/setup.mjs`, `scripts/smoke.mjs`. `docker-compose.yml`, `docker-compose.full.yml`, `apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/web/nginx.conf`, `.dockerignore`. See DEPLOYMENT.

