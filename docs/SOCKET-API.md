# Socket API

Complete realtime protocol for HOWL. Source of truth: `apps/api/src/socket.ts`. **56 registered commands.** No REST besides `GET /health`. No source references.

## Transport

- **Socket.IO 4**, path `/socket.io`, `cors.origin:"*"`. Client `transports:["websocket"]`. Reconnection 500/4000 ms.
- **Auth**: `socket.handshake.auth.token` = JWT HS256 `{userId}`, 30d, `JWT_SECRET`. `io.use` verifies; invalid/absent → `userId=null` (still connects). Re-`connect()` on token change. Many commands then `"unauthenticated"`.
- Web client `apps/web/src/socket.ts`: `connectSocket`, `request<T>`, `on`, `emit`, `getSocket`.

### Client → server

**`request`** `{command, payload?, reqId}`. `reqId` echoed. `payload` any. **10s client timeout**.
**`join room`** `<channelId:string>` → socket room `channel:<id>` + `addChannelPresence` + `stage state`.
**`leave room`** `<channelId:string>` → leave + cleanup + promote + `stage state`.
`user:<id>` auto-joined.

### Server → client

| Event | Payload | Scope |
|---|---|---|
| `response` | `{reqId, data}` or `{reqId, error}` | to caller |
| `presence global` | `{count, users: PublicUser[≤24]}` | global |
| `presence update` | `{channelId, count, users}` | `channel:<id>` |
| `stage state` | `StagePayload` | `channel:<id>` |
| `message new` | `MessageDTO` | `channel:<id>` |
| `reaction new` | `{id,channelId,emoji,userId,nickname,createdAt}` | `channel:<id>` |
| `gift new` | `GiftDTO` | `channel:<id>` |
| `notification new` | `{type,text,actor,createdAt}` (+`type:"gift"|"follow"`) | `user:<id>` |
| `banner update` | `{message}` | global |

### Connection lifecycle (important fix)

On `connection`, **listeners attach synchronously**; `ready` resolves user in background; every handler `await ready`. **First packet on `connect` is not dropped.** `disconnect` cleans presence + stage. 

### Error semantics

`handlers[command]` unknown → `{reqId,error:"unknown command: X"}`. Handler `try/catch` → `{reqId,error: e.message}`. No thrown crashes. Common: `unauthenticated`, `not found`, `VIP only channel`, `VIP lounge — members only`, `VIP only analytics`, `VIP only mission`, `only the host can promote`, `only the host can remove speakers`, `cannot remove the host`, `only the owner can edit this channel`, `you do not own this item`, `you already own this item`, `not enough credits — top up in the Store`, `not enough credits — top up first`, `requires level N`, `slow down a little`, `empty message`, `message too long (500 characters max)`, `unknown gift`, `you cannot gift yourself`, `recipient not found`, `you cannot follow yourself`, `user not found`, `that is you`, `mission not complete yet`, `already claimed`, `you already have X access`, `channel name must be at least 3 characters`, `nickname too short`, `password must be at least 6 characters`, `email already registered`, `invalid email or password`, `missing fields`, `you are not on stage`, `user is not in the queue`, `stage is full`. 

## Types

```ts
type VipTier = "free" | "vip" | "premium";

// UserDTO (auth register/login, user get, user update, user upgrade vip, user equip item, mission claim, store purchase*, toUserDto)
type UserDTO = { id; email; nickname; avatarUrl: string|null; bio; vipTier: VipTier; reputationPoints: number; level: number; credits: number; equippedCharm: string|null; equippedFrame: string|null; createdAt: string|null; };

// PublicUser
type PublicUser = { id; nickname; avatarUrl: string|null; vipTier: string; reputationPoints: number; level: number; bio: string; equippedCharm: string|null; equippedFrame: string|null; };

type MessageDTO = { id; channelId; senderId; senderNickname; senderVipTier: string; senderLevel: number; senderCharm: string|null; senderFrame: string|null; type: string; body: string; createdAt: string; };

type ChannelDTO = { id; name; description; ownerId; owner: PublicUser|null; category; verificationTier; subscriptionTier; isVipOnly; vipLounge; stageEnabled; broadcasterCount; consumerCount; memberCount; cover; tags: string[]; language; pinnedMessage: string|null; rules; isMember; online; lastMessage: {body;nickname;createdAt}|null; createdAt; };

type Seat = { index; userId; nickname; vipTier; level; muted; speaking; handRaised; ambient; equippedCharm: string|null; equippedFrame: string|null; };
type QueueEntry = { userId; nickname; vipTier; level; requestedAt: number; position: number; };
type StagePayload = { channelId; ownerId; seats: (Seat|null)[] /*8*/; queue: QueueEntry[]; online: number; }; // +seated,queuePosition on stage join/leave
type Charm = { id; name; emoji; price; rarity; description; };
type GiftDTO = { id; charmId; charm: Charm; amount; createdAt; from: PublicUser; to: PublicUser; channelId: string|null; };
```

## Commands (56)

### auth
| command | auth | payload | returns |
|---|---|---|---|
| `auth register` | no | `{email,password,nickname}` (email trim/lower; nickname≥2; pw≥6; unique) | `{user:UserDTO, token}`; `free`,1000 credits,`"New to the pack."`; joins `user:`; sets online |
| `auth login` | no | `{email,password}` | `{user:UserDTO, token}`; `invalid email or password` |

### users
| command | auth | payload | returns |
|---|---|---|---|
| `user get` | **yes** | — | `UserDTO` |
| `user get by id` | no | `{id}` | `PublicUser` + `{email:isSelf?email:null, credits:isSelf?credits:null, counts, isFollowing, isContact, recentGifts[6], ownedChannels[6], online}` |
| `user update` | **yes** | `{nickname?,bio?,avatarUrl?}` (nickname≥2; bio≤240; `""`→null avatar) | `UserDTO` |
| `user upgrade vip` | **yes** | `{tier?}` `vip`(1000)/`premium`(5000; default `vip`) | `{user,cost}`; rep +cost/2; errors `you already have …`,`not enough credits — top up in the Store` |
| `user inventory` | **yes** | — | `UserItem[]` (`{id,userId,itemId,kind,name,icon,equipped,createdAt}`) |
| `user equip item` | **yes** | `{itemId}` | `{user,items}`; clears same-kind equipped; `equippedCharm`/`equippedFrame` for `charm`/`frame` |

### channels
| command | auth | payload | returns |
|---|---|---|---|
| `channel list` | no | `{category?,q?}` | `ChannelDTO[]`; non-VIP hides `isVipOnly`; `consumerCount desc, createdAt desc`; `isMember` |
| `channel mine` | **yes** | — | `ChannelDTO[]` (member) |
| `channel get` | no | `{id}` | `ChannelDTO`; **VIP-only check** |
| `channel create` | **yes** | `{name,description?,category?,cover?,tags?[],|string,language?,isVipOnly?,vipLounge?,rules?}` name≥3; desc≤240; rules≤500; **VIP-gated flags**; `isVipOnly` + `vipLounge` silently off if not VIP; VIP→`verificationTier:"verified"`,`subscriptionTier:"premium"`; owner member | `ChannelDTO` |
| `channel update` | **yes owner** | `{id,description?,category?,cover?,pinnedMessage?,rules?,tags?}` pinned≤200; rules≤500; desc≤240 | `ChannelDTO` |
| `channel join` | **yes** | `{id}` | `{ok,channelId}`; VIP-only; creates member (`micQueuePosition` vip1/free100) |
| `channel leave` | **yes** | `{id}` | `{ok}` |
| `channel members` | no | `{id}` | `[{id,nickname,avatarUrl,vipTier,level,reputationPoints,equippedCharm,equippedFrame,role,joinedAt,online}]`; VIP-only check; `role asc,joinedAt asc` |
| `channel kpis` | **yes VIP** | `{id}` | `{memberCount,messageCount,vipMemberCount,vipConversionRate,broadcasterCount,consumerCount,online,giftCount,giftCredits,messages24h,activeMembers24h,newMembers7d,topGifters[3],topReceivers[3],histogram[7]}` |

### messages
| command | auth | payload | returns |
|---|---|---|---|
| `message list` | no | `{channelId,limit?}` limit≤120 def80 | `MessageDTO[]` (chronological); VIP-only check |
| `message send` | **yes** | `{channelId,body}` non-empty;≤500; VIP-only; `vipLounge` VIP-only; cooldown VIP200/free600 `slow down a little`; `type:"text"` | `MessageDTO`; emits `message new` |

### stage (8 seats; no audio)
| command | auth | payload | returns |
|---|---|---|---|
| `stage get` | no | `{channelId}` | `StagePayload` |
| `stage join` | **yes** | `{channelId}` | `StagePayload & {seated,queuePosition}`; owner seat0; VIP priority front; VIP displace `ambient`; `promoteNext`; `stage state` |
| `stage leave` | **yes** | `{channelId}` | `StagePayload & {seated:false,queuePosition:0}`; `removeFromStage`+`promoteNext` |
| `stage mute` | **yes** | `{muted}` | `{ok,muted}`; `you are not on stage`; muting clears speaking |
| `stage speaking` | **yes** | `{speaking}` | `{ok}`; `ok:false` if not seated; can’t speak if muted |
| `stage hand` | **yes** | `{raised}` | seated `{ok,handRaised}`; not seated → joins/leaves queue `{ok,queued}` |
| `stage promote` | **yes host** | `{userId}` | `StagePayload`; `only the host can promote`; `user is not in the queue`; `stage is full`; empty `i>0` |
| `stage remove` | **yes host** | `{userId}` | `StagePayload`; `only the host can remove speakers`; `cannot remove the host`; `removeFromStage`+`promoteNext` |

### reactions
| `reaction send` | **yes** | `{channelId,emoji}` allowed `❤️🔥😂👏🎉😮💯🌹` else `❤️` | `{ok}`; `reaction new`; not persisted |

### gifts
| `gift catalog` | no | — | `Charm[6]` (rose10/common,heart25/common,star50/rare,gem100/rare,crown500/epic,rocket1000/legendary) |
| `gift send` | **yes** | `{toUserId,charmId,channelId?}` not self; insufficient; transaction sender−price; recipient rep+max(1,floor(price/2)); `Gift`; optional `type:"gift"` message | `{ok,charm,credits,gift}`; `gift new`+`message new`+`notification new` |
| `gift leaderboard` | no | `{channelId?,period?:"week"}` | `{topGifters[5],topReceivers[5],totalCredits}`; row `{userId,nickname,vipTier,level,equippedCharm,equippedFrame,credits,count}` |
| `gift recent` | no | `{channelId?}` | 12 `{id,charmId,charm,amount,createdAt,from,to}` |

### follows
| `follow add` | **yes** | `{userId}` not self; upsert | `{ok,isFollowing,followers}`; `notification new` |
| `follow delete` | **yes** | `{userId}` | `{ok,isFollowing,followers}` |
| `follow list` | **yes** | — | `(PublicUser & {online,since})[]` |
| `follow count` | no | `{userId?}` def self | `{followers,following}` |
| `follow status` | no | `{userId}` | `{isFollowing}` |

### contacts
| `contact add` | **yes** | `{userId}` not self; upsert | `{ok}` |
| `contact delete` | **yes** | `{userId}` | `{ok}` |
| `contact list` | **yes** | — | `(PublicUser & {online,since})[]` |
| `contact suggestions` | **yes** | — | `(PublicUser & {online})[]` top6 rep; excl self+contacts |

### missions
| `mission categories` | no | — | `[all,daily,challenge,vip]` |
| `mission list` | no | — | `Mission[]` + `{progress,rawProgress,completed,claimed}`; metric `messages/channels/gifts/reputation`; progress=min(raw,target) |
| `mission get` | no | `{id}` | `Mission` |
| `mission claim` | **yes** | `{missionId}` `vip`→VIP; not claimed; completed; `MissionClaim`; rep+reward; `level=floor(rep/1000)+1` | `{ok,reward,reputationPoints,level,user}` |
| `mission summary` | no | — | `{total,claimed,completed,totalReward,claimedReward,streak}` |

### store
| `store credit list` | no | — | `CreditPackage[]` (`credits,priceUsd,repBonus,webOnly,label,badge,sortOrder`) |
| `store product list` | no | — | `(Product & {owned})[]` |
| `store product get` | no | `{id}` | `Product` |
| `store purchase product` | **yes** | `{productId}` `level>=reputationLevelGate`; insufficient; not owned; transaction `-priceCredits`; `UserItem` | `{ok,user,item}` |
| `store purchase credits` | **yes** | `{packageId}` +credits +repBonus; **no payment** | `{ok,user,credits}` |

### leaderboard
| `leaderboard top` | no | `{metric?,period?}` `reputation`(def)/`gifts`/`followers`/`messages`; `gifts` `period:"week"`; top25 | rows `{rank,userId,nickname,vipTier,level,reputationPoints,equippedCharm,equippedFrame,value,count?}` |

### events
| `event list` | no | — | `{...event,host,channelName}` `isLive desc,startsAt asc` |
| `event get` | no | `{id}` | event |
| `event join` | **yes** | `{id}` `joinChannel`+`attendees++` | `{ok,channelId}` |

### experiences
| `experience build list` | no | — | 4 `{id,displayName,icon,description,players,prize,accent}` |
| `experience build` | no | `{experienceId,buildType?,contextType?}` def first | `{...,launchUrl:null}` |

### search
| `search all` | no | `{q}` empty→empty; VIP filter | `{channels[6],users[6],events[4]}` |

### notifications
| `notification list` | no | — | `{items[≤20]}` gifts10+follows10+banner; `{id,type,text,createdAt,actor}` |

### banner / admin
| `banner get` | no | — | `{message}` |
| `admin dashboard get message` | no | — | `{message}` def `"Welcome to the pack."` |
| `admin dashboard update message` | **yes** (no admin role) | `{message≤200}` | `{ok,message}`; `Setting banner`; `banner update` global |
| `admin stats` | **yes** (no admin role) | — | `{users,channels,messages,gifts,creditsCirculating,online,topChannels[5],recentUsers[5]}` |

### presence
| `presence online` | no | — | `{count,users[≤24]}` |

## Examples

```ts
// login + hydrate
const s = io("http://localhost:4000", { auth: { token }, transports: ["websocket"] });
s.emit("request", { command: "auth login", payload: { email, password }, reqId: "1" });
s.on("response", (m) => { if (m.reqId === "1") { /* m.data.token */ } });

// join a channel room + chat
s.emit("join room", channelId);
s.emit("request", { command: "channel join", payload: { id: channelId }, reqId: "2" });
s.emit("request", { command: "message send", payload: { channelId, body: "hi" }, reqId: "3" });
s.on("message new", (m) => {});
s.on("stage state", (st) => {});
s.on("reaction new", (r) => {});
s.on("gift new", (g) => {});
s.on("notification new", (n) => {});
s.on("banner update", (b) => {});
s.on("presence update", (p) => {});
```

```js
// Node smoke uses `io`, collects `response` by `reqId`, 8s timeout. See scripts/smoke.mjs.
```

## Limits & honesty

`SEAT_COUNT=8`; no audio; `speaking` flag; `unknown command`; error strings; **no authorization beyond `unauthenticated`+VIP+owner**; no admin role; no rate limit besides message cooldown; `CORS_ORIGIN` http + Socket.IO `*`. `message send` `type:"gift"` produced internally. `event join` doesn’t prevent double; `attendees` not decremented. `notification` not persisted. Reactions not persisted. `VIP_PERKS` not server-read. `stageEnabled` not enforced. `vipLounge` restricts posting, not reading (beyond `isVipOnly`). `admin dashboard update message` any authed. `webOnly` not enforced. `@wolf/shared` `Message.type` includes `voice`/`image` but api only emits `text`/`gift`. 
