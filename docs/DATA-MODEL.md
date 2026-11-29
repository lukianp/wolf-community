# Data model

PostgreSQL 16 + Prisma 5. Source: `apps/api/prisma/schema.prisma`. Migrations `apps/api/prisma/migrations`. CUID PKs. `@updatedAt`. No `@db.*` overrides. Seed `apps/api/prisma/seed.ts`.

## Overview

14 models. No `Notification`, no `Reaction`, no `MissionProgress`, no `Subscription`, no `Voice`. VIP = `User.vipTier`. Admin = no model. Presence/stage runtime in-memory (not DB).

```
User 1─* Channel(ownerId)        User 1─* ChannelMember  *─1 Channel
User 1─* Message                User 1─* MissionClaim  *─1 Mission
User 1─* Follow(followerId)     User 1─* Follow(followingId)   @@unique(followerId,followingId)
User 1─* Contact(ownerId)       User 1─* Contact(contactId)     @@unique(ownerId,contactId)
User 1─* Gift(fromId)           User 1─* Gift(toId)  *─?1 Channel  @@index
User 1─* UserItem               User 1─* Event(hostId)  Event *─?1 Channel
Setting (key,value)             Product   CreditPackage   Mission
Channel 1─* ChannelMember @@unique(channelId,userId)   Channel 1─* Message   Channel 1─* Gift
```

## Models

### User
| field | type | default/notes |
|---|---|---|
| id | String PK | `@default(cuid())` |
| email | String **@unique** | lowercased app-side |
| passwordHash | String | bcrypt 10 |
| nickname | String | |
| avatarUrl | String? | |
| bio | String | `""`; ≤240 app |
| vipTier | String | `"free"`; `free|vip|premium` |
| reputationPoints | Int | 0 |
| level | Int | 1; derived `floor(rep/1000)+1` app |
| credits | Int | 1000 |
| equippedCharm | String? | itemId |
| equippedFrame | String? | itemId |
| createdAt | DateTime | `now()` |
| updatedAt | DateTime | `@updatedAt` |
Relations: `ownedChannels`,`memberships`,`messages`,`following`,`followers`,`contactEntries`,`contactOf`,`giftsSent`,`giftsReceived`,`items`,`hostedEvents`. `toUserDto` strips `passwordHash`. 

### Channel
id; name; description `""`≤240; ownerId→User; category `"other"`; verificationTier `"none"`(`verified` VIP); subscriptionTier `"regular"`(`premium` VIP); **isVipOnly** false; **vipLounge** false; stageEnabled true; broadcasterCount 0; consumerCount 0; cover `"aurora"`; tags `""`(CSV→array DTO); language `"en"`; pinnedMessage?≤200; rules `""`≤500; createdAt. `members`,`messages`,`gifts`,`events`. 

### ChannelMember
id; channelId→Channel **cascade**; userId→User **cascade**; role `"member"`(`owner`;`moderator` seed; **not enforced**); micQueuePosition? (vip1/free100/owner0); joinedAt `now()`. **`@@unique([channelId,userId])`.** 

### Message
id; channelId→Channel cascade; senderId→User; type `"text"`(`gift`); body; createdAt. **`@@index([channelId,createdAt])`.** No edit/delete. 

### Mission
id; categoryId; title; description; reward 0; target 1; metric `"messages"`(`channels`,`gifts`,`reputation`); icon; sortOrder 0; createdAt; `claims`. 

### MissionClaim
id; userId; missionId→Mission cascade; claimedAt `now()`. **`@@unique([userId,missionId])`.** `@@index([userId,claimedAt])`. 

### Product
id; name; description `""`; icon `"?"`; imageUrl?; priceCredits; reputationLevelGate 0; rarity `"common"`; kind `"cosmetic"`(`charm`,`frame`,`mic`,`badge`,`theme`); sortOrder 0; createdAt. 

### CreditPackage
id; credits; priceUsd Float; repBonus 0; webOnly false; label `""`; badge?; sortOrder 0. **No real payment.** 

### Follow
id; followerId→User cascade; followingId→User cascade; createdAt. **`@@unique([followerId,followingId])`.** `@@index([followingId,createdAt])`. 

### Contact
id; ownerId→User cascade; contactId→User cascade; createdAt. **`@@unique([ownerId,contactId])`.** 

### Gift
id; fromId→User cascade; toId→User cascade; channelId→Channel? **SetNull**; charmId; amount 0; createdAt. `@@index([channelId,createdAt])`,`@@index([toId,createdAt])`,`@@index([fromId,createdAt])`. 

### UserItem
id; userId→User cascade; itemId; kind `"cosmetic"`; name; icon `"?"`; equipped false; createdAt. **`@@unique([userId,itemId])`.** `itemId`=`Product.id`. One equipped per `kind` app-enforced. 

### Event
id; title; description `""`; category `"other"`; cover `"aurora"`; hostId→User; channelId→Channel? **SetNull**; startsAt; endsAt?; isLive false; attendees 0; createdAt. 

### Setting
key PK; value. `key="banner"`. 

## Prisma config

`generator client { provider="prisma-client-js" }`; `datasource db { provider="postgresql"; url=env("DATABASE_URL") }`. `@prisma/client` 5.20 + `prisma` 5.20. `apps/api/src/db.ts` `new PrismaClient()`. `env.ts` `process.env.DATABASE_URL=…`. 

## Seeds (`prisma/seed.ts`, `npm run db:seed`, `npx tsx prisma/seed.ts`)

**Destructive** `deleteMany` order then recreate. `bcrypt.hash("password123",10)`. 

- **10 users** `…@wolf.local` pw `password123`: alice(free), vip(vip VIP_Viper,equippedCharm crown,equippedFrame gold), premium(premium PremiumPete,rocket,diamond), luna/omar/sara/kareem/noor(**moderator**)/zayd/layla. reputation/level/credits varied. `bio`. 
- **10 channels** `ch-general,ch-vip,ch-vip-stage,ch-free-stage,ch-gaming,ch-late-night,ch-arabic,ch-tech,ch-music,ch-football`. `ch-vip`/`ch-vip-stage` `isVipOnly`,`vipLounge`. VIP owners. covers/category/language/tags/rules. Members. 
- **8 missions** categories daily/challenge/vip metrics messages/channels/gifts/reputation rewards. 
- **8 products** kinds charm/frame/cosmetic/theme/mic/badge. 
- **4 credit packages**. 
- **6 events**. **42 messages**. **18 follows**. **20 gifts**. `Setting banner`. 

## Derived (not stored)

`level`, mission `progress`, leaderboard `value`, `vipConversionRate`, KPIs, `notification list`, `memberCount`, `online`, `consumerCount+online`, `isMember`, `isFollowing`, `isContact`, `owned`, stage `seats/queue`, `lastMessage`, `recentGifts`. 

## Migrations

`apps/api/prisma/migrations/20261129181921_init`, `20261129182049_phases`, `migration_lock.toml` (`postgresql`). `migrate dev`/`migrate deploy`. `db push`. `generate`. 

## Schema excerpt

```prisma
model User { id String @id @default(cuid()); email String @unique; passwordHash String; nickname String; avatarUrl String?; bio String @default(""); vipTier String @default("free"); reputationPoints Int @default(0); level Int @default(1); credits Int @default(1000); equippedCharm String?; equippedFrame String?; createdAt DateTime @default(now()); updatedAt DateTime @updatedAt; /* relations */ }
model Channel { id String @id @default(cuid()); name String; description String @default(""); ownerId String; category String @default("other"); verificationTier String @default("none"); subscriptionTier String @default("regular"); isVipOnly Boolean @default(false); vipLounge Boolean @default(false); stageEnabled Boolean @default(true); broadcasterCount Int @default(0); consumerCount Int @default(0); cover String @default("aurora"); tags String @default(""); language String @default("en"); pinnedMessage String?; rules String @default(""); createdAt DateTime @default(now()); /* members messages gifts events owner */ }
model ChannelMember { id String @id @default(cuid()); channelId String; userId String; role String @default("member"); micQueuePosition Int?; joinedAt DateTime @default(now()); @@unique([channelId,userId]) }
model Message { id String @id @default(cuid()); channelId String; senderId String; type String @default("text"); body String; createdAt DateTime @default(now()); @@index([channelId,createdAt]) }
model Mission { id String @id @default(cuid()); categoryId String; title String; description String; reward Int @default(0); target Int @default(1); metric String @default("messages"); icon String @default("?"); sortOrder Int @default(0); createdAt DateTime @default(now()) }
model MissionClaim { id String @id @default(cuid()); userId String; missionId String; claimedAt DateTime @default(now()); @@unique([userId,missionId]) }
model Product { id String @id @default(cuid()); name String; description String @default(""); icon String @default("?"); imageUrl String?; priceCredits Int; reputationLevelGate Int @default(0); rarity String @default("common"); kind String @default("cosmetic"); sortOrder Int @default(0); createdAt DateTime @default(now()) }
model CreditPackage { id String @id @default(cuid()); credits Int; priceUsd Float; repBonus Int @default(0); webOnly Boolean @default(false); label String @default(""); badge String?; sortOrder Int @default(0) }
model Follow { id String @id @default(cuid()); followerId String; followingId String; createdAt DateTime @default(now()); @@unique([followerId,followingId]) }
model Contact { id String @id @default(cuid()); ownerId String; contactId String; createdAt DateTime @default(now()); @@unique([ownerId,contactId]) }
model Gift { id String @id @default(cuid()); fromId String; toId String; channelId String?; charmId String; amount Int @default(0); createdAt DateTime @default(now()) }
model UserItem { id String @id @default(cuid()); userId String; itemId String; kind String @default("cosmetic"); name String; icon String @default("?"); equipped Boolean @default(false); createdAt DateTime @default(now()); @@unique([userId,itemId]) }
model Event { id String @id @default(cuid()); title String; description String @default(""); category String @default("other"); cover String @default("aurora"); hostId String; channelId String?; startsAt DateTime; endsAt DateTime?; isLive Boolean @default(false); attendees Int @default(0); createdAt DateTime @default(now()) }
model Setting { key String @id; value String }
```
(see file for full relations/cascades.)

See SOCKET-API · CONFIGURATION · DEPLOYMENT.
