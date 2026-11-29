import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const now = Date.now();
const minutesAgo = (m: number) => new Date(now - m * 60_000);
const daysAgo = (d: number) => new Date(now - d * 86_400_000);

type SeedUser = {
  email: string;
  nickname: string;
  vipTier: string;
  reputationPoints: number;
  level: number;
  credits: number;
  bio: string;
  equippedCharm?: string;
  equippedFrame?: string;
};

const users: SeedUser[] = [
  { email: "alice@wolf.local", nickname: "Alice", vipTier: "free", reputationPoints: 320, level: 4, credits: 5000, bio: "Coffee, code and late-night talks. Usually in the Pack House." },
  { email: "vip@wolf.local", nickname: "VIP_Viper", vipTier: "vip", reputationPoints: 8450, level: 12, credits: 12500, bio: "Host of the VIP Lounge. Music nerd, mic hoarder, professional enabler.", equippedCharm: "crown", equippedFrame: "gold" },
  { email: "premium@wolf.local", nickname: "PremiumPete", vipTier: "premium", reputationPoints: 24800, level: 30, credits: 50000, bio: "Premium member. Collector of crowns and terrible puns.", equippedCharm: "rocket", equippedFrame: "diamond" },
  { email: "luna@wolf.local", nickname: "Luna", vipTier: "vip", reputationPoints: 15200, level: 18, credits: 9000, bio: "Singer. Late-night sessions in Sound Garden. Requests open.", equippedCharm: "star", equippedFrame: "gold" },
  { email: "omar@wolf.local", nickname: "Omar", vipTier: "free", reputationPoints: 980, level: 7, credits: 2200, bio: "Here for the football and the arguments about football." },
  { email: "sara@wolf.local", nickname: "Sara", vipTier: "vip", reputationPoints: 11200, level: 15, credits: 7000, bio: "Majlis regular. Storyteller. Will absolutely make you tea.", equippedCharm: "heart" },
  { email: "kareem@wolf.local", nickname: "Kareem", vipTier: "free", reputationPoints: 1500, level: 9, credits: 3000, bio: "Build Lab. Shipping something small every week." },
  { email: "noor@wolf.local", nickname: "Noor", vipTier: "premium", reputationPoints: 19800, level: 22, credits: 30000, bio: "Community moderator. Kind but firm. Read the room rules.", equippedFrame: "diamond" },
  { email: "zayd@wolf.local", nickname: "Zayd", vipTier: "free", reputationPoints: 150, level: 3, credits: 1200, bio: "New here. Say hi." },
  { email: "layla@wolf.local", nickname: "Layla", vipTier: "vip", reputationPoints: 6400, level: 11, credits: 8000, bio: "Open mic host. First-timers welcome. Bring a story.", equippedCharm: "gem" },
];

const channels = [
  { id: "ch-general", name: "The Pack House", description: "The front porch of the community. Chill talk, daily banter and whoever shows up.", owner: "alice@wolf.local", category: "talkshow", cover: "aurora", tags: "chill,community,english", language: "en", broadcasterCount: 3, consumerCount: 128, pinnedMessage: "Be kind, take the mic, and introduce yourself 👋", rules: "1. Be respectful.\n2. No spam or self-promo.\n3. Keep it friendly for newcomers.", verificationTier: "verified" },
  { id: "ch-vip", name: "VIP Lounge", description: "The gold room. Priority mics, unfiltered conversation and the people who keep this place alive.", owner: "vip@wolf.local", category: "talkshow", cover: "gold", tags: "vip,exclusive,lounge", language: "en", isVipOnly: true, vipLounge: true, broadcasterCount: 4, consumerCount: 64, pinnedMessage: "VIP Night every Thursday at 9PM.", rules: "VIP members only. No screenshots, no drama.", verificationTier: "premium", subscriptionTier: "premium" },
  { id: "ch-vip-stage", name: "VIP Stage", description: "Live performances and premium shows. Front row seats for VIP members.", owner: "vip@wolf.local", category: "music", cover: "sunset", tags: "music,live,vip", language: "en", isVipOnly: true, broadcasterCount: 3, consumerCount: 212, pinnedMessage: "Tonight: Luna live at 9PM.", rules: "Keep chat clean during performances.", verificationTier: "premium", subscriptionTier: "premium" },
  { id: "ch-free-stage", name: "Open Stage", description: "Everyone gets a mic. Music, poetry, comedy, chaos. First-timers encouraged.", owner: "layla@wolf.local", category: "music", cover: "ocean", tags: "music,openmic,poetry", language: "en", broadcasterCount: 2, consumerCount: 340, pinnedMessage: "Sign up in chat with 🎤 and we'll call you up.", rules: "One song or five minutes. Cheer loudly.", verificationTier: "verified" },
  { id: "ch-gaming", name: "Respawn Arena", description: "Squad up, talk trash, find a team. Tournaments every weekend.", owner: "omar@wolf.local", category: "gaming", cover: "neon", tags: "gaming,valorant,pc", language: "en", broadcasterCount: 4, consumerCount: 186, pinnedMessage: "Respawn Cup finals tonight — check Events.", rules: "No harassment. Losses are temporary, clips are forever.", verificationTier: "verified" },
  { id: "ch-late-night", name: "Late Night Talks", description: "After midnight, the real conversations start. Deep talks, soft voices, no judgment.", owner: "noor@wolf.local", category: "talkshow", cover: "midnight", tags: "latenight,deeptalks,chill", language: "en", broadcasterCount: 2, consumerCount: 97, pinnedMessage: "Headphones on. Speak softly.", rules: "Respect privacy. What is said here stays here.", verificationTier: "verified" },
  { id: "ch-arabic", name: "Majlis", description: "أهلاً وسهلاً — Arabic conversation, culture and stories. Everyone welcome.", owner: "sara@wolf.local", category: "talkshow", cover: "desert", tags: "arabic,majlis,culture", language: "ar", broadcasterCount: 3, consumerCount: 154, pinnedMessage: "مرحباً بكم في المجلس ☕", rules: "احترام الجميع. لا سياسة.", verificationTier: "verified" },
  { id: "ch-tech", name: "Build Lab", description: "Founders, builders and curious people shipping things. Demos on Fridays.", owner: "kareem@wolf.local", category: "tech", cover: "cyber", tags: "tech,startups,code", language: "en", broadcasterCount: 2, consumerCount: 73, pinnedMessage: "Demo Friday: show something you shipped this week.", rules: "No recruiting spam. Share what you built.", verificationTier: "verified" },
  { id: "ch-music", name: "Sound Garden", description: "Indie, lo-fi and late-night playlists. Live sets from community artists.", owner: "luna@wolf.local", category: "music", cover: "forest", tags: "music,indie,chill", language: "en", broadcasterCount: 3, consumerCount: 261, pinnedMessage: "Request a song in chat 🎶", rules: "No mic hogging. One request per person.", verificationTier: "verified" },
  { id: "ch-football", name: "Golden Goal", description: "Match threads, hot takes and the occasional peace treaty. Football is life.", owner: "omar@wolf.local", category: "sports", cover: "stadium", tags: "football,sports,derby", language: "en", broadcasterCount: 2, consumerCount: 119, pinnedMessage: "Derby day thread is pinned in chat.", rules: "Banter yes. Abuse no.", verificationTier: "verified" },
];

const memberships: Record<string, { email: string; role: string }[]> = {
  "ch-general": [
    { email: "alice@wolf.local", role: "owner" }, { email: "zayd@wolf.local", role: "member" },
    { email: "omar@wolf.local", role: "member" }, { email: "noor@wolf.local", role: "moderator" },
    { email: "kareem@wolf.local", role: "member" }, { email: "sara@wolf.local", role: "member" },
  ],
  "ch-vip": [
    { email: "vip@wolf.local", role: "owner" }, { email: "premium@wolf.local", role: "member" },
    { email: "luna@wolf.local", role: "member" }, { email: "noor@wolf.local", role: "moderator" },
    { email: "sara@wolf.local", role: "member" },
  ],
  "ch-vip-stage": [
    { email: "vip@wolf.local", role: "owner" }, { email: "luna@wolf.local", role: "cohost" },
    { email: "premium@wolf.local", role: "member" }, { email: "layla@wolf.local", role: "member" },
  ],
  "ch-free-stage": [
    { email: "layla@wolf.local", role: "owner" }, { email: "alice@wolf.local", role: "member" },
    { email: "zayd@wolf.local", role: "member" }, { email: "luna@wolf.local", role: "cohost" },
    { email: "omar@wolf.local", role: "member" },
  ],
  "ch-gaming": [
    { email: "omar@wolf.local", role: "owner" }, { email: "kareem@wolf.local", role: "member" },
    { email: "zayd@wolf.local", role: "member" }, { email: "premium@wolf.local", role: "member" },
    { email: "vip@wolf.local", role: "member" },
  ],
  "ch-late-night": [
    { email: "noor@wolf.local", role: "owner" }, { email: "alice@wolf.local", role: "member" },
    { email: "sara@wolf.local", role: "member" }, { email: "luna@wolf.local", role: "member" },
  ],
  "ch-arabic": [
    { email: "sara@wolf.local", role: "owner" }, { email: "omar@wolf.local", role: "member" },
    { email: "layla@wolf.local", role: "member" }, { email: "noor@wolf.local", role: "member" },
    { email: "vip@wolf.local", role: "member" },
  ],
  "ch-tech": [
    { email: "kareem@wolf.local", role: "owner" }, { email: "alice@wolf.local", role: "member" },
    { email: "premium@wolf.local", role: "member" }, { email: "noor@wolf.local", role: "member" },
  ],
  "ch-music": [
    { email: "luna@wolf.local", role: "owner" }, { email: "vip@wolf.local", role: "member" },
    { email: "layla@wolf.local", role: "member" }, { email: "sara@wolf.local", role: "member" },
    { email: "alice@wolf.local", role: "member" },
  ],
  "ch-football": [
    { email: "omar@wolf.local", role: "owner" }, { email: "zayd@wolf.local", role: "member" },
    { email: "kareem@wolf.local", role: "member" }, { email: "sara@wolf.local", role: "member" },
  ],
};

const missions = [
  { id: "m-chat-5", categoryId: "daily", title: "First Words", description: "Send 5 messages in any channel", reward: 50, target: 5, metric: "messages", icon: "💬", sortOrder: 1 },
  { id: "m-join-1", categoryId: "daily", title: "Find Your Pack", description: "Join your first channel", reward: 20, target: 1, metric: "channels", icon: "🚪", sortOrder: 2 },
  { id: "m-chat-50", categoryId: "daily", title: "Conversation Starter", description: "Send 50 messages across the community", reward: 250, target: 50, metric: "messages", icon: "🗣️", sortOrder: 3 },
  { id: "m-gift-1", categoryId: "daily", title: "Generous Spirit", description: "Send your first gift to another member", reward: 100, target: 1, metric: "gifts", icon: "🎁", sortOrder: 4 },
  { id: "m-join-3", categoryId: "challenge", title: "Explorer", description: "Join 3 different channels", reward: 150, target: 3, metric: "channels", icon: "🧭", sortOrder: 5 },
  { id: "m-gift-10", categoryId: "challenge", title: "Big Spender", description: "Send 10 gifts to creators", reward: 500, target: 10, metric: "gifts", icon: "💎", sortOrder: 6 },
  { id: "m-rep-5000", categoryId: "challenge", title: "Rising Star", description: "Reach 5,000 reputation points", reward: 2000, target: 5000, metric: "reputation", icon: "🌟", sortOrder: 7 },
  { id: "m-vip-stage", categoryId: "vip", title: "VIP Host", description: "VIP only — join 5 channels and own the room", reward: 1000, target: 5, metric: "channels", icon: "👑", sortOrder: 8 },
];

const products = [
  { id: "prod-charm-star", name: "Star Charm", description: "A small star that follows your avatar everywhere.", icon: "⭐", priceCredits: 100, reputationLevelGate: 0, rarity: "common", kind: "charm", sortOrder: 1 },
  { id: "prod-name-glow", name: "Name Glow", description: "Soft violet glow around your display name.", icon: "✨", priceCredits: 300, reputationLevelGate: 1, rarity: "common", kind: "cosmetic", sortOrder: 2 },
  { id: "prod-frame-gold", name: "Gold Frame", description: "A warm gold ring for your avatar.", icon: "🖼️", priceCredits: 500, reputationLevelGate: 2, rarity: "rare", kind: "frame", sortOrder: 3 },
  { id: "prod-charm-crown", name: "Crown Charm", description: "For the person who runs the room.", icon: "👑", priceCredits: 750, reputationLevelGate: 5, rarity: "epic", kind: "charm", sortOrder: 4 },
  { id: "prod-theme-neon", name: "Neon Profile Theme", description: "A neon-lit profile cover and accent palette.", icon: "🌈", priceCredits: 900, reputationLevelGate: 4, rarity: "rare", kind: "theme", sortOrder: 5 },
  { id: "prod-mic-gold", name: "Golden Mic Skin", description: "Your mic seat shines gold on every stage.", icon: "🎙️", priceCredits: 1200, reputationLevelGate: 6, rarity: "epic", kind: "mic", sortOrder: 6 },
  { id: "prod-badge-founder", name: "Founder Badge", description: "A permanent badge for early community members.", icon: "🏅", priceCredits: 1500, reputationLevelGate: 10, rarity: "epic", kind: "badge", sortOrder: 7 },
  { id: "prod-frame-diamond", name: "Diamond Frame", description: "The rarest frame in the store. Cold, sharp, unmistakable.", icon: "💎", priceCredits: 2000, reputationLevelGate: 8, rarity: "legendary", kind: "frame", sortOrder: 8 },
];

const packages = [
  { id: "pkg-starter", credits: 100, priceUsd: 0.99, repBonus: 0, webOnly: false, label: "Starter", badge: null, sortOrder: 1 },
  { id: "pkg-plus", credits: 550, priceUsd: 4.99, repBonus: 50, webOnly: false, label: "Plus", badge: "Popular", sortOrder: 2 },
  { id: "pkg-pro", credits: 1200, priceUsd: 9.99, repBonus: 200, webOnly: true, label: "Pro", badge: "Web only", sortOrder: 3 },
  { id: "pkg-legend", credits: 3000, priceUsd: 19.99, repBonus: 750, webOnly: false, label: "Legend", badge: "Best value", sortOrder: 4 },
];

const events = [
  { id: "evt-vip-night", title: "VIP Night: Live Sessions", description: "Luna and friends take the VIP Stage for an hour of live music, requests and backstage chat.", category: "music", cover: "sunset", host: "vip@wolf.local", channelId: "ch-vip-stage", startsAt: minutesAgo(35), endsAt: minutesAgo(-85), isLive: true, attendees: 312 },
  { id: "evt-respawn-cup", title: "Respawn Cup — Finals", description: "The community tournament final. Watch parties in chat, casters on stage, bragging rights forever.", category: "gaming", cover: "neon", host: "omar@wolf.local", channelId: "ch-gaming", startsAt: minutesAgo(20), endsAt: minutesAgo(-120), isLive: true, attendees: 540 },
  { id: "evt-majlis", title: "Friday Majlis", description: "Stories, coffee and open conversation in Arabic. Bring a friend.", category: "talkshow", cover: "desert", host: "sara@wolf.local", channelId: "ch-arabic", startsAt: minutesAgo(-120), endsAt: minutesAgo(-240), isLive: false, attendees: 180 },
  { id: "evt-openmic", title: "Open Mic: First Timers", description: "Five minutes, one mic, zero judgment. The friendliest stage on the internet.", category: "music", cover: "ocean", host: "layla@wolf.local", channelId: "ch-free-stage", startsAt: minutesAgo(-60 * 24), endsAt: minutesAgo(-60 * 26), isLive: false, attendees: 96 },
  { id: "evt-build-lab", title: "Build Lab: Shipping Night", description: "Show something you shipped this week. Demos, feedback, and suspiciously strong coffee.", category: "tech", cover: "cyber", host: "kareem@wolf.local", channelId: "ch-tech", startsAt: minutesAgo(-60 * 48), endsAt: minutesAgo(-60 * 50), isLive: false, attendees: 74 },
  { id: "evt-derby", title: "Golden Goal Derby", description: "Match thread, live reactions and the least toxic football debate you will find.", category: "sports", cover: "stadium", host: "omar@wolf.local", channelId: "ch-football", startsAt: minutesAgo(-60 * 72), endsAt: minutesAgo(-60 * 74), isLive: false, attendees: 260 },
];

async function main() {
  const hash = await bcrypt.hash("password123", 10);
  const byEmail = new Map<string, string>();

  for (const u of users) {
    const row = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        nickname: u.nickname,
        vipTier: u.vipTier,
        reputationPoints: u.reputationPoints,
        level: u.level,
        credits: u.credits,
        bio: u.bio,
        equippedCharm: u.equippedCharm ?? null,
        equippedFrame: u.equippedFrame ?? null,
      },
      create: {
        email: u.email,
        passwordHash: hash,
        nickname: u.nickname,
        vipTier: u.vipTier,
        reputationPoints: u.reputationPoints,
        level: u.level,
        credits: u.credits,
        bio: u.bio,
        equippedCharm: u.equippedCharm,
        equippedFrame: u.equippedFrame,
      },
    });
    byEmail.set(u.email, row.id);
  }

  for (const c of channels) {
    const ownerId = byEmail.get(c.owner)!;
    await prisma.channel.upsert({
      where: { id: c.id },
      update: {
        name: c.name, description: c.description, ownerId, category: c.category,
        cover: c.cover, tags: c.tags, language: c.language,
        broadcasterCount: c.broadcasterCount, consumerCount: c.consumerCount,
        isVipOnly: Boolean(c.isVipOnly), vipLounge: Boolean(c.vipLounge),
        pinnedMessage: c.pinnedMessage, rules: c.rules,
        verificationTier: c.verificationTier ?? "none",
        subscriptionTier: c.subscriptionTier ?? "regular",
      },
      create: {
        id: c.id, name: c.name, description: c.description, ownerId, category: c.category,
        cover: c.cover, tags: c.tags, language: c.language,
        broadcasterCount: c.broadcasterCount, consumerCount: c.consumerCount,
        isVipOnly: Boolean(c.isVipOnly), vipLounge: Boolean(c.vipLounge),
        pinnedMessage: c.pinnedMessage, rules: c.rules,
        verificationTier: c.verificationTier ?? "none",
        subscriptionTier: c.subscriptionTier ?? "regular",
      },
    });
  }

  for (const [channelId, list] of Object.entries(memberships)) {
    for (const m of list) {
      const userId = byEmail.get(m.email)!;
      await prisma.channelMember.upsert({
        where: { channelId_userId: { channelId, userId } },
        update: { role: m.role },
        create: { channelId, userId, role: m.role },
      });
    }
  }

  await prisma.missionClaim.deleteMany();
  await prisma.mission.deleteMany();
  await prisma.mission.createMany({ data: missions });

  await prisma.product.deleteMany();
  await prisma.product.createMany({ data: products });
  await prisma.creditPackage.deleteMany();
  await prisma.creditPackage.createMany({ data: packages });

  for (const e of events) {
    const hostId = byEmail.get(e.host)!;
    await prisma.event.upsert({
      where: { id: e.id },
      update: {
        title: e.title, description: e.description, category: e.category, cover: e.cover,
        hostId, channelId: e.channelId, startsAt: e.startsAt, endsAt: e.endsAt,
        isLive: e.isLive, attendees: e.attendees,
      },
      create: {
        id: e.id, title: e.title, description: e.description, category: e.category, cover: e.cover,
        hostId, channelId: e.channelId, startsAt: e.startsAt, endsAt: e.endsAt,
        isLive: e.isLive, attendees: e.attendees,
      },
    });
  }

  await prisma.setting.upsert({
    where: { key: "banner" },
    update: { value: "🎉 VIP Night starts at 9PM — join the VIP Stage" },
    create: { key: "banner", value: "🎉 VIP Night starts at 9PM — join the VIP Stage" },
  });

  if ((await prisma.message.count()) < 10) {
    const msgs: { channelId: string; senderId: string; type?: string; body: string; createdAt: Date }[] = [
      { channelId: "ch-general", senderId: byEmail.get("alice@wolf.local")!, body: "Morning pack ☀️ what are we talking about today?", createdAt: minutesAgo(180) },
      { channelId: "ch-general", senderId: byEmail.get("omar@wolf.local")!, body: "Did anyone watch the match last night? Robbed.", createdAt: minutesAgo(172) },
      { channelId: "ch-general", senderId: byEmail.get("noor@wolf.local")!, body: "New members: say hi in chat and we'll give you the mic 👋", createdAt: minutesAgo(160) },
      { channelId: "ch-general", senderId: byEmail.get("zayd@wolf.local")!, body: "Hi everyone! Just joined. This place looks fun.", createdAt: minutesAgo(150) },
      { channelId: "ch-general", senderId: byEmail.get("sara@wolf.local")!, body: "Welcome Zayd! Coffee is on the left, chaos is on the right.", createdAt: minutesAgo(148) },
      { channelId: "ch-general", senderId: byEmail.get("kareem@wolf.local")!, body: "I shipped a tiny thing last night. Demo in Build Lab on Friday.", createdAt: minutesAgo(120) },
      { channelId: "ch-general", senderId: byEmail.get("alice@wolf.local")!, body: "Let's get a round of intros going. Mic is open 🎙️", createdAt: minutesAgo(90) },
      { channelId: "ch-general", senderId: byEmail.get("premium@wolf.local")!, body: "PremiumPete in the building. I brought crowns.", createdAt: minutesAgo(60) },
      { channelId: "ch-vip", senderId: byEmail.get("vip@wolf.local")!, body: "VIP Lounge is open. Priority mics all night 👑", createdAt: minutesAgo(140) },
      { channelId: "ch-vip", senderId: byEmail.get("premium@wolf.local")!, body: "The only room where the silence is also premium.", createdAt: minutesAgo(132) },
      { channelId: "ch-vip", senderId: byEmail.get("luna@wolf.local")!, body: "I'll do a short set at 9. Requests in chat.", createdAt: minutesAgo(120) },
      { channelId: "ch-vip", senderId: byEmail.get("noor@wolf.local")!, body: "Reminder: what happens in the lounge stays in the lounge.", createdAt: minutesAgo(100) },
      { channelId: "ch-vip", senderId: byEmail.get("sara@wolf.local")!, body: "Someone send the crown. I need to feel important.", createdAt: minutesAgo(80) },
      { channelId: "ch-vip-stage", senderId: byEmail.get("vip@wolf.local")!, body: "VIP Stage is live. Front row is yours.", createdAt: minutesAgo(70) },
      { channelId: "ch-vip-stage", senderId: byEmail.get("luna@wolf.local")!, body: "Sound check done. Starting with something slow 🎶", createdAt: minutesAgo(55) },
      { channelId: "ch-vip-stage", senderId: byEmail.get("premium@wolf.local")!, body: "Sent a rocket. Worth every credit.", createdAt: minutesAgo(40), type: "gift" },
      { channelId: "ch-free-stage", senderId: byEmail.get("layla@wolf.local")!, body: "Open mic starts in 10. First-timers get the first three slots.", createdAt: minutesAgo(95) },
      { channelId: "ch-free-stage", senderId: byEmail.get("zayd@wolf.local")!, body: "I might try. Never done this before.", createdAt: minutesAgo(88) },
      { channelId: "ch-free-stage", senderId: byEmail.get("alice@wolf.local")!, body: "Do it. We're all terrible together.", createdAt: minutesAgo(85) },
      { channelId: "ch-free-stage", senderId: byEmail.get("luna@wolf.local")!, body: "Cheering for you Zayd 🎤", createdAt: minutesAgo(80) },
      { channelId: "ch-gaming", senderId: byEmail.get("omar@wolf.local")!, body: "Respawn Cup finals tonight. Need two subs for the watch party.", createdAt: minutesAgo(110) },
      { channelId: "ch-gaming", senderId: byEmail.get("kareem@wolf.local")!, body: "I'm in. I'll bring the terrible takes.", createdAt: minutesAgo(104) },
      { channelId: "ch-gaming", senderId: byEmail.get("zayd@wolf.local")!, body: "Count me in. What time?", createdAt: minutesAgo(98) },
      { channelId: "ch-gaming", senderId: byEmail.get("premium@wolf.local")!, body: "9PM. Loser buys crowns.", createdAt: minutesAgo(90) },
      { channelId: "ch-late-night", senderId: byEmail.get("noor@wolf.local")!, body: "It's quiet hours. Headphones on, voices low.", createdAt: minutesAgo(65) },
      { channelId: "ch-late-night", senderId: byEmail.get("alice@wolf.local")!, body: "I love this room. It feels like a 3AM kitchen.", createdAt: minutesAgo(58) },
      { channelId: "ch-late-night", senderId: byEmail.get("sara@wolf.local")!, body: "That's the nicest thing anyone has said about a kitchen.", createdAt: minutesAgo(50) },
      { channelId: "ch-arabic", senderId: byEmail.get("sara@wolf.local")!, body: "أهلاً بالجميع في المجلس ☕", createdAt: minutesAgo(130) },
      { channelId: "ch-arabic", senderId: byEmail.get("omar@wolf.local")!, body: "منورين! من عندنا اليوم؟", createdAt: minutesAgo(125) },
      { channelId: "ch-arabic", senderId: byEmail.get("layla@wolf.local")!, body: "أنا هنا، ومعي حكاية جديدة", createdAt: minutesAgo(118) },
      { channelId: "ch-arabic", senderId: byEmail.get("noor@wolf.local")!, body: "سمعناها كلها، بس نعيدها عشانك 😄", createdAt: minutesAgo(110) },
      { channelId: "ch-tech", senderId: byEmail.get("kareem@wolf.local")!, body: "Demo Friday: what did you ship this week?", createdAt: minutesAgo(75) },
      { channelId: "ch-tech", senderId: byEmail.get("alice@wolf.local")!, body: "A tiny dashboard. It only broke twice.", createdAt: minutesAgo(70) },
      { channelId: "ch-tech", senderId: byEmail.get("premium@wolf.local")!, body: "That's a personal record. Ship it.", createdAt: minutesAgo(66) },
      { channelId: "ch-music", senderId: byEmail.get("luna@wolf.local")!, body: "Sound Garden playlist is updated. Mostly sad songs, as requested.", createdAt: minutesAgo(85) },
      { channelId: "ch-music", senderId: byEmail.get("vip@wolf.local")!, body: "Add something with a beat, please. We're not all in our feelings.", createdAt: minutesAgo(80) },
      { channelId: "ch-music", senderId: byEmail.get("layla@wolf.local")!, body: "Speak for yourself. I'm always in my feelings.", createdAt: minutesAgo(76) },
      { channelId: "ch-music", senderId: byEmail.get("sara@wolf.local")!, body: "Requesting Fairuz or I riot.", createdAt: minutesAgo(70) },
      { channelId: "ch-football", senderId: byEmail.get("omar@wolf.local")!, body: "Derby day. Predictions below. Be honest, be wrong.", createdAt: minutesAgo(105) },
      { channelId: "ch-football", senderId: byEmail.get("kareem@wolf.local")!, body: "2-1. Last minute. Chaos.", createdAt: minutesAgo(100) },
      { channelId: "ch-football", senderId: byEmail.get("zayd@wolf.local")!, body: "0-0 and everyone falls asleep.", createdAt: minutesAgo(94) },
      { channelId: "ch-football", senderId: byEmail.get("sara@wolf.local")!, body: "The most realistic prediction wins.", createdAt: minutesAgo(88) },
    ];
    await prisma.message.createMany({ data: msgs });
  }

  if ((await prisma.follow.count()) === 0) {
    const pairs = [
      ["alice@wolf.local", "vip@wolf.local"], ["alice@wolf.local", "luna@wolf.local"], ["alice@wolf.local", "noor@wolf.local"],
      ["vip@wolf.local", "alice@wolf.local"], ["vip@wolf.local", "sara@wolf.local"], ["vip@wolf.local", "luna@wolf.local"],
      ["premium@wolf.local", "vip@wolf.local"], ["premium@wolf.local", "noor@wolf.local"],
      ["omar@wolf.local", "kareem@wolf.local"], ["omar@wolf.local", "zayd@wolf.local"],
      ["sara@wolf.local", "layla@wolf.local"], ["sara@wolf.local", "noor@wolf.local"],
      ["kareem@wolf.local", "alice@wolf.local"], ["noor@wolf.local", "alice@wolf.local"],
      ["zayd@wolf.local", "alice@wolf.local"], ["zayd@wolf.local", "vip@wolf.local"],
      ["layla@wolf.local", "luna@wolf.local"], ["layla@wolf.local", "vip@wolf.local"],
    ] as const;
    await prisma.follow.createMany({
      data: pairs.map(([a, b], i) => ({
        followerId: byEmail.get(a)!, followingId: byEmail.get(b)!, createdAt: daysAgo(3 - (i % 3)),
      })),
    });
  }

  if ((await prisma.gift.count()) === 0) {
    const gifts = [
      ["premium@wolf.local", "vip@wolf.local", "ch-vip-stage", "rocket", 1000, 0],
      ["vip@wolf.local", "luna@wolf.local", "ch-vip-stage", "crown", 500, 0],
      ["alice@wolf.local", "luna@wolf.local", "ch-music", "star", 50, 0],
      ["noor@wolf.local", "alice@wolf.local", "ch-general", "heart", 25, 0],
      ["omar@wolf.local", "kareem@wolf.local", "ch-tech", "rose", 10, 0],
      ["sara@wolf.local", "layla@wolf.local", "ch-arabic", "gem", 100, 0],
      ["layla@wolf.local", "luna@wolf.local", "ch-music", "crown", 500, 1],
      ["premium@wolf.local", "noor@wolf.local", "ch-late-night", "diamond", 100, 1],
      ["vip@wolf.local", "sara@wolf.local", "ch-arabic", "star", 50, 1],
      ["zayd@wolf.local", "alice@wolf.local", "ch-general", "heart", 25, 2],
      ["kareem@wolf.local", "omar@wolf.local", "ch-football", "rose", 10, 2],
      ["premium@wolf.local", "luna@wolf.local", "ch-music", "rocket", 1000, 2],
      ["noor@wolf.local", "sara@wolf.local", "ch-arabic", "crown", 500, 3],
      ["alice@wolf.local", "vip@wolf.local", "ch-vip", "gem", 100, 3],
      ["omar@wolf.local", "zayd@wolf.local", "ch-gaming", "star", 50, 4],
      ["sara@wolf.local", "noor@wolf.local", "ch-late-night", "heart", 25, 4],
      ["vip@wolf.local", "premium@wolf.local", "ch-vip", "crown", 500, 5],
      ["layla@wolf.local", "sara@wolf.local", "ch-arabic", "rose", 10, 5],
      ["premium@wolf.local", "vip@wolf.local", "ch-vip", "rocket", 1000, 6],
      ["alice@wolf.local", "noor@wolf.local", "ch-general", "star", 50, 6],
    ] as const;
    await prisma.gift.createMany({
      data: gifts.map(([from, to, channelId, charmId, amount, d]) => ({
        fromId: byEmail.get(from)!, toId: byEmail.get(to)!, channelId, charmId, amount, createdAt: daysAgo(d),
      })),
    });
  }

  console.log("Seeded 10 users, 10 channels, missions, store, events, gifts and follows.");
  console.log("Logins: alice@wolf.local / vip@wolf.local / premium@wolf.local — password123");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
