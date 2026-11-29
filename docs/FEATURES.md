# Features — how the site works

Complete user-facing reference for **HOWL** (“Find your pack.”). This describes actual implemented behavior, including honest demo-grade limits. Technical wire format: [SOCKET-API.md](SOCKET-API.md). Data: [DATA-MODEL.md](DATA-MODEL.md).

## 1. App shell

- **Single-page app**, React Router, everything wrapped in `<Shell/>`. **Desktop sidebar + mobile bottom nav + drawer**, topbar (presence count, credits, **EN/AR**, notifications, avatar, search). **Banner** bar (admin-set). `Ctrl/⌘ + K` **SearchPalette**. `document.dir`/`lang`. `/` → `/discover`. `404`. `ScrollToTop`. Dark premium UI.
- **Auth-optional browsing**: most reads work signed-out; many actions require auth. `App.tsx` hydrates `user get` on token; transient error keeps session.

### Routes

| Route | Page | Purpose |
|---|---|---|
| `/` | → `/discover` | redirect |
| `/discover` | Discover | browse channels; search; categories; VIP gating; create |
| `/g/:id` | Channel | live channel: chat, stage, reactions, gifts, members, kpis |
| `/create` | CreateChannel | 4-step create-channel wizard |
| `/missions` | Missions | missions; progress; claim; streak; summary |
| `/store` | Store | credit packages; cosmetics; equip |
| `/events` | Events | events; live; join |
| `/gaming` | Gaming | games shell (demo); local table chat |
| `/leaderboard` | Leaderboard | reputation / gifts / followers / messages |
| `/contacts` | Contacts | contacts + suggestions |
| `/charms` | Charms | inventory; equip; shop; preview |
| `/stars` | StarGifts | gift catalog; gift-of-week; feed; leaderboards; budget |
| `/vip` | Vip | VIP upgrade + perks + VIP-in-channels |
| `/admin` | Admin | stats + banner (no role check; demo) |
| `/profile` | Profile | own profile |
| `/u/:id` | Profile | public profile + counts + recent gifts + owned channels + follow/contact |
| `/login` | Login | sign in |
| `/register` | Register | sign up |
| `*` | NotFound | 404 |


## 2. Identity & profile

- **Register**: email (unique, lowercased), password ≥6, nickname ≥2. New user `free`, **1000 credits**, `reputationPoints 0`, `level 1`, `"New to the pack."`. Returns JWT.
- **Login**: email+password (bcrypt); `invalid email or password`. JWT **30 days**, `localStorage`. Reconnect re-auth.
- **Profile**: nickname (≥2), bio (≤240), avatarUrl; **level** `floor(rep/1000)+1`; reputation; credits (own only); VIP badge; **equippedCharm/Frame**; `counts` (followers/following/giftsReceived/memberships/ownedChannels/messages); `isFollowing`/`isContact`; **recentGifts (6)**; **ownedChannels (6)**; `online`; `email`/`credits` null unless self; owned-channel count etc. `user update`.
- **Avatar/frames/charms** via inventory.

## 3. Channels

- Fields: name, description, owner, **category**, **cover** (10 gradient keys), **tags**, **language**, **rules**, **pinnedMessage**, `verificationTier`, `subscriptionTier`, **`isVipOnly`**, **`vipLounge`**, `stageEnabled`, `broadcasterCount`, `consumerCount`, `memberCount`, `isMember`, `online`, `lastMessage`, `createdAt`.
- **Categories** (`apps/web` `CATEGORIES`): `all,music,talkshow,gaming,sports,tech,other`. (Server stores any string; seed uses `music,talkshow,gaming,sports,tech`.) 
- **Covers**: `aurora,gold,sunset,ocean,neon,midnight,desert,cyber,forest,stadium`.
- **Discover**: `channel list` `{category,q}`; **non-VIP cannot see `isVipOnly`**; sorted `consumerCount desc, createdAt desc`; search name/description/tags (insensitive); `isMember`.
- **Create** (`/create`, `channel create`): name ≥3; desc ≤240; rules ≤500; cover; category; language; tags; **`isVipOnly` + `vipLounge` only honored if VIP** (silently forced off otherwise); owner member `micQueuePosition 0`; **VIP owners get `verificationTier:"verified"`, `subscriptionTier:"premium"`**. Wizard preview; `rooms:refresh`. **VIP gating links `/vip`.**
- **Update** (owner only): description,category,cover,pinnedMessage,rules,tags.
- **Join/leave**: `channel join` (VIP-only check; creates `ChannelMember`, role owner/member, **`micQueuePosition` vip 1 / free 100**); `channel leave`. DB membership + socket room are separate. `channel mine`. `channel members`. 

## 4. Live stage (voice-room; **no audio**)

Per channel **8 seats**. Host **seat 0** (ambient); up to **3 ambient** members auto-filled (seats 1–3); rest empty. **Mic queue** with position; `requestedAt`. 

- `stage get`; `stage join`; `stage leave`.
- **VIP priority**: free users can’t take an open seat while VIP waits; VIP **unshifted** to front of queue; VIP can **displace an `ambient` seat**; owner can take seat 0; **`micQueuePosition` vip1/free100**. (`packages/shared` `VIP_PERKS.micPriority` advertises it; enforcement is in `stage join`.)
- `promoteNext`: on leave/remove, **next in queue** → first empty seat `i>0`. Host `stage promote {userId}`; host `stage remove {userId}` (can’t remove host). 
- **mute** (`stage mute`; muting clears speaking); **speaking** flag (`stage speaking`, can’t speak if muted; not seated `ok:false`); **raise hand** (`stage hand`; seated toggles `handRaised`, not seated → joins queue / leaves queue). 
- **Presence** in channel; `online`. `stage state` broadcast. `leave room`/`disconnect` removes + promotes. 
- **Honest:** no WebRTC/SFU, no audio, no recording; `speaking` is client-set; in-memory single-process; “mic queue” not real mic. `stageEnabled` field exists; not enforced. 

## 5. Chat

- `message list` latest N (≤120, default 80) reversed; `message send`. 
- **Rate limit**: per-user in-memory cooldown **VIP 200 ms / free 600 ms** (`"slow down a little"`). 
- **500 chars**; non-empty; `type:"text"` + `type:"gift"`; **VIP-only**; **`vipLounge` members-only posting** (note: `vipLounge` restricts *sending*; reading not separately gated beyond `isVipOnly`). 
- `message new`. Sender DTO incl nickname/tier/level/charm/frame. No edit/delete. Plain text. 

## 6. Reactions

- `reaction send {channelId,emoji}`; allowed **❤️ 🔥 😂 👏 🎉 😮 💯 🌹**; invalid→❤️. `reaction new` `{id,channelId,emoji,userId,nickname,createdAt}` to room. **Not persisted.** 

## 7. Gifting (credits economy)

- **6 gifts** (`gift catalog`): 

| id | name | emoji | price (credits) | rarity |
|---|---|---|---|---|
| rose | Rose | 🌹 | 10 | common |
| heart | Heart | 💖 | 25 | common |
| star | Star | ⭐ | 50 | rare |
| gem | Diamond | 💎 | 100 | rare |
| crown | Crown | 👑 | 500 | epic |
| rocket | Rocket | 🚀 | 1000 | legendary |

- `gift send {toUserId,charmId,channelId?}`: auth; **not self**; insufficient→error; **transaction**: sender `-price`, recipient **reputation +max(1,floor(price/2))**; `Gift` row; **optional gift message `type:"gift"`** in channel; `gift new` + `message new` + recipient **`notification new`**. Returns `{ok,charm,credits,gift}`; caller updates credits. 
- **Leaderboard** `gift leaderboard {channelId?,period:"week"}`: top **5** gifters + top **5** receivers + `totalCredits`; optional `channelId`; weekly filter. Rows `{userId,nickname,vipTier,level,equippedCharm,equippedFrame,credits,count}`. 
- **Recent** `gift recent` 12. **StarGifts `/stars`**: catalog, rarity filter, gift-of-week, live `gift new`, tabs, budget, `GiftPicker`. **GiftPicker** recipient keyed. 

## 8. Follows & contacts

- **Follow**: `follow add` (not self; upsert; **`notification new`**); `follow delete`; `follow list` (+online+since); `follow count`; `follow status`. `Follow @@unique`. 
- **Contacts**: `contact add` (not self); `contact delete`; `contact list` (+online+since); **`contact suggestions`** top 6 by reputation excluding self+existing. `Contact @@unique`. 
- No “block/mute user”. 

## 9. Missions (quests)

- `Mission {id,categoryId,title,description,reward,target,metric,icon,sortOrder}`. **8 seeded**. **Categories**: `all,daily,challenge,vip`. **Metrics**: `messages,channels,gifts,reputation`. 
- `progressFor` real DB counts: messages sent, channels joined, gifts sent, reputation. `progress=min(raw,target)`, `rawProgress`, `completed`, `claimed`. 
- `mission claim {missionId}`: auth; **`vip` category requires VIP**; not already claimed (`@@unique`); completed check; **`reputationPoints +reward`**; **recompute `level=floor(rep/1000)+1`**; returns reward. **No credit reward**, reputation only. 
- `mission summary`: `{total,claimed,completed,totalReward,claimedReward,streak}`. **Streak**: consecutive days with claims (today or yesterday start; UTC date). `/missions`. No periodic reset; no explicit “daily” reset in DB; category label “Daily”. 

## 10. Store & Charms (inventory)

- **Credit packages** `store credit list`: `CreditPackage {credits,priceUsd,repBonus,webOnly,label,badge}`. **4 seeded.** `store purchase credits {packageId}`: **+credits, +repBonus; no real payment; `priceUsd` inert; `webOnly` not enforced.** 
- **Products** `store product list`/`get`: `Product {name,description,icon,imageUrl,priceCredits,reputationLevelGate,rarity,kind,sortOrder}` + `owned`. **8 seeded.** **kinds**: `charm,frame,cosmetic,theme,mic,badge`. `store purchase product`: auth; **level gate `u.level >= reputationLevelGate`**; insufficient; already owned; transaction `-priceCredits`; `UserItem` created; returns `{user,item}`. 
- **Inventory** `user inventory`. **`user equip item {itemId}`**: **one equipped per `kind`**; `equippedCharm` for `kind:"charm"`, `equippedFrame` for `kind:"frame"`. **Charms `/charms`.** 
- **No real money, no refunds, no trading.** 

## 11. VIP-in-channels *(headline)*

**Tiers**: `free`, `vip`, `premium`. `isVip = vipTier==="vip"||"premium"`. 

**Upgrade**: `user upgrade vip {tier}`; `vip` **1000** / `premium` **5000** credits; can’t downgrade; `premium` blocks re-upgrade; **reputation +cost/2**; `/vip`. **No real billing.** 

**Server-enforced VIP perks** (accurate):
- **VIP-only channels**: non-VIP `channel list` hides; `channel get`/`members`/`message list`/`message send` reject `"VIP only channel"`; `search all` filters; `joinChannel` rejects; reading vs writing nuances above. 
- **VIP lounge**: channel flag; **posting** requires VIP (`"VIP lounge — members only"`); creation gated; VIP-only seeds `ch-vip`,`ch-vip-stage`. 
- **Channel creation**: only VIP can set `isVipOnly`/`vipLounge`; VIP owners `verificationTier:"verified"`, `subscriptionTier:"premium"`. 
- **Stage priority**: VIP queue front; displace ambient; `micQueuePosition`. 
- **Chat speed**: VIP 200ms vs 600ms cooldown. 
- **Channel KPIs** `channel kpis`: **VIP-only**. Returns memberCount,messageCount,vipMemberCount,**vipConversionRate**,broadcasterCount,consumerCount,online,giftCount,giftCredits,messages24h,activeMembers24h,newMembers7d,**topGifters/topReceivers(3)**,**histogram(7d)**. 
- **VIP missions**: `vip` category. 
- **Credit surfaces**: VIP `/stars`, store, etc. (UI); not a separate VIP credit rate. 
- **`packages/shared` `VIP_PERKS`** is an advertised constant `{micPriority,messageRateLimit:60,exclusiveLounge,vipBadge,vipGiftBoost:1.5,analyticsAccess,priorityQueue}`; **not read by server**; **actual** rates are 200/600ms, `vipGiftBoost` not applied, `analyticsAccess`=channel kpis. 

**Honest**: VIP is an in-app status spending credits; no real payment. 

## 12. Leaderboards

`leaderboard top {metric,period}`; top **25**; metrics **`reputation` (default), `gifts`, `followers`, `messages`**. `gifts` `period:"week"`; sums `Gift.amount`; followers `_count`; messages `_count`. `/leaderboard`. **Gift leaderboard** separate (`gift leaderboard`, top5). **Mission** separate. 

## 13. Events

`Event {title,description,category,cover,host,channel?,startsAt,endsAt?,isLive,attendees}`. `event list` sorted `isLive desc, startsAt asc`; `event get`; `event join {id}` → `joinChannel` + `attendees++` → `{channelId}`. `/events`. **6 seeded.** No per-user RSVP table; no notification; no admin create. Countdown UI. 

## 14. Gaming

`/gaming`. `experience build list` **4**: **Carrom** (🎯,2-4,500), **Lonoo** (🃏,2-6,750), **XO Battles** (❌,2,250), **Golden Goal** (⚽,2-8,1000). `experience build` returns `{...,launchUrl:null}`. **No engine**; **prize display copy**; **per-game table chat local-only**; **honest demo labels**. 

## 15. Admin

`/admin`. `admin stats` (**auth only; no admin role**): `users,channels,messages,gifts,creditsCirculating,online,topChannels(5),recentUsers(5)`. **Banner**: `banner get`, `admin dashboard get message`, `admin dashboard update message {message≤200}` (**auth only**); `Setting key="banner"`; **`banner update`** global; shown in Shell + notifications. Economy/rooms/members panels; **honest system-status (Voice/Payments = Demo)**. `ChannelMember.role` `owner/member/moderator` **not enforced**. 

## 16. Notifications

`notification list` `{items}` ≤20. Sources: **gifts received** (10) + **new followers** (10) + **banner system**. `notification new` pushed (`gift`,`follow`). **Not persisted.** `Shell` `NotificationsPanel` + toasts; `useNotifications`. No read-state server. 

## 17. Search

`search all {q}`; empty→empty; **channels 6** (name/desc/tags; VIP filter), **users 6** (nickname), **events 4** (title); `Ctrl/⌘K`. 

## 18. Presence

`presence online`; `presence global`; `presence update`. Online dots. Count in shell. 

## 19. Internationalization & design

**EN + AR**; `useI18n`; `dir` `rtl`/`ltr`; `<html dir/lang>`; dictionary; toggle. **Design system** (`index.css`): dark, **violet/fuchsia**, **gold VIP**, **pink Premium**, `Space Grotesk`/`Manrope`, glass `.panel`, `btn-*`, `badge-*`, `chip`, `seat-orb`, `skeleton`, `reaction-float`, `gift-pop`, `progress`, animations, **reduced-motion**, responsive, `CoverArt`, `Avatar`, `Badge`, `Modal`, `EmptyState`, `Spinner`, `Logo`, `StatTile`, `PageHeader`, `UserRow`, `ChannelCard`. Covers. 

## 20. Realtime push (summary)

`response`,`presence global`,`presence update`,`stage state`,`message new`,`reaction new`,`gift new`,`notification new`,`banner update`. `join room`/`leave room`. 10s request timeout. Reconnect. 

## Honest scope

No real voice/audio; no WebRTC; no payments; no OAuth; no game engine; no admin RBAC; no role enforcement; in-memory single-process realtime; minimal rate limit; derived notifications; `VIP_PERKS` not server-read; no persisted reactions; `priceUsd` inert; `launchUrl:null`; `stageEnabled`/`vipLounge` nuances above. Demo `.local` accounts `password123`. See README “Honest scope” + DEPLOYMENT §18.

