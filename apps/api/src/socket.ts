import { Server as IOServer } from "socket.io";
import type { Server as HttpServer } from "http";
import { prisma } from "./db.js";
import { verifyToken, getUserById, toUserDto, hashPassword, verifyPassword, signToken } from "./auth.js";
import type { Socket } from "socket.io";

type Ctx = { userId: string | null; socket: Socket; user?: any };

type PublicUser = {
  id: string;
  nickname: string;
  avatarUrl: string | null;
  vipTier: string;
  reputationPoints: number;
  level: number;
  bio: string;
  equippedCharm: string | null;
  equippedFrame: string | null;
};

type Seat = {
  index: number;
  userId: string;
  nickname: string;
  vipTier: string;
  level: number;
  muted: boolean;
  speaking: boolean;
  handRaised: boolean;
  ambient: boolean;
  equippedCharm: string | null;
  equippedFrame: string | null;
};

type QueueEntry = {
  userId: string;
  nickname: string;
  vipTier: string;
  level: number;
  requestedAt: number;
};

type RoomState = {
  channelId: string;
  ownerId: string;
  seats: (Seat | null)[];
  queue: QueueEntry[];
};

const SEAT_COUNT = 8;
const handlers: Record<string, (ctx: Ctx, payload: any) => Promise<any>> = {};

const online = new Map<string, { user: PublicUser; sockets: number }>();
const channelPresence = new Map<string, Map<string, { user: PublicUser; sockets: number }>>();
const stageRooms = new Map<string, RoomState>();
const roomPromises = new Map<string, Promise<RoomState>>();
const lastMessageAt = new Map<string, number>();

const CHARMS = [
  { id: "rose", name: "Rose", emoji: "🌹", price: 10, rarity: "common", description: "A classic. Never misses." },
  { id: "heart", name: "Heart", emoji: "💖", price: 25, rarity: "common", description: "Warm, fuzzy, slightly chaotic." },
  { id: "star", name: "Star", emoji: "⭐", price: 50, rarity: "rare", description: "For people who light up the room." },
  { id: "gem", name: "Diamond", emoji: "💎", price: 100, rarity: "rare", description: "Cold. Sharp. Expensive." },
  { id: "crown", name: "Crown", emoji: "👑", price: 500, rarity: "epic", description: "They run the room. Everyone knows it." },
  { id: "rocket", name: "Rocket", emoji: "🚀", price: 1000, rarity: "legendary", description: "The loudest way to say thank you." },
];

function register(cmd: string, fn: (ctx: Ctx, payload: any) => Promise<any>) {
  handlers[cmd] = fn;
}

function isVip(u: any) {
  return u?.vipTier === "vip" || u?.vipTier === "premium";
}

function publicUser(u: any): PublicUser {
  return {
    id: u.id,
    nickname: u.nickname,
    avatarUrl: u.avatarUrl ?? null,
    vipTier: u.vipTier,
    reputationPoints: u.reputationPoints ?? 0,
    level: u.level ?? 1,
    bio: u.bio ?? "",
    equippedCharm: u.equippedCharm ?? null,
    equippedFrame: u.equippedFrame ?? null,
  };
}

function charmById(id: string) {
  return CHARMS.find((c) => c.id === id) ?? CHARMS[0];
}

function messageDto(m: any) {
  return {
    id: m.id,
    channelId: m.channelId,
    senderId: m.senderId,
    senderNickname: m.sender?.nickname ?? "Unknown",
    senderVipTier: m.sender?.vipTier ?? "free",
    senderLevel: m.sender?.level ?? 1,
    senderCharm: m.sender?.equippedCharm ?? null,
    senderFrame: m.sender?.equippedFrame ?? null,
    type: m.type,
    body: m.body,
    createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : m.createdAt,
  };
}

function channelOnline(channelId: string) {
  return channelPresence.get(channelId)?.size ?? 0;
}

function mapChannel(c: any, opts: { isMember?: boolean; online?: number } = {}) {
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    ownerId: c.ownerId,
    owner: c.owner ? publicUser(c.owner) : null,
    category: c.category,
    verificationTier: c.verificationTier,
    subscriptionTier: c.subscriptionTier,
    isVipOnly: c.isVipOnly,
    vipLounge: c.vipLounge,
    stageEnabled: c.stageEnabled,
    broadcasterCount: c.broadcasterCount,
    consumerCount: c.consumerCount + (opts.online ?? 0),
    memberCount: c._count?.members ?? c.memberCount ?? 0,
    cover: c.cover ?? "aurora",
    tags: typeof c.tags === "string" ? c.tags.split(",").map((t: string) => t.trim()).filter(Boolean) : c.tags ?? [],
    language: c.language ?? "en",
    pinnedMessage: c.pinnedMessage ?? null,
    rules: c.rules ?? "",
    isMember: Boolean(opts.isMember),
    online: opts.online ?? 0,
    lastMessage: c.messages?.[0]
      ? {
          body: c.messages[0].body,
          nickname: c.messages[0].sender?.nickname ?? "Unknown",
          createdAt: c.messages[0].createdAt instanceof Date ? c.messages[0].createdAt.toISOString() : c.messages[0].createdAt,
        }
      : null,
    createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : c.createdAt,
  };
}

function addOnline(u: any) {
  const existing = online.get(u.id);
  if (existing) existing.sockets += 1;
  else online.set(u.id, { user: publicUser(u), sockets: 1 });
  emitGlobalPresence();
}

function removeOnline(userId: string) {
  const existing = online.get(userId);
  if (!existing) return;
  existing.sockets -= 1;
  if (existing.sockets <= 0) online.delete(userId);
  emitGlobalPresence();
}

function emitGlobalPresence() {
  const users = [...online.values()].map((v) => v.user).slice(0, 24);
  ioInstance?.emit("presence global", { count: online.size, users });
}

function addChannelPresence(channelId: string, u: any) {
  let room = channelPresence.get(channelId);
  if (!room) {
    room = new Map();
    channelPresence.set(channelId, room);
  }
  const existing = room.get(u.id);
  if (existing) existing.sockets += 1;
  else room.set(u.id, { user: publicUser(u), sockets: 1 });
  emitChannelPresence(channelId);
}

function removeChannelPresence(channelId: string, userId: string) {
  const room = channelPresence.get(channelId);
  if (!room) return false;
  const existing = room.get(userId);
  if (!existing) return false;
  existing.sockets -= 1;
  if (existing.sockets <= 0) room.delete(userId);
  if (room.size === 0) channelPresence.delete(channelId);
  emitChannelPresence(channelId);
  return room.has(userId);
}

function emitChannelPresence(channelId: string) {
  const room = channelPresence.get(channelId);
  const users = room ? [...room.values()].map((v) => v.user) : [];
  ioInstance?.to(`channel:${channelId}`).emit("presence update", {
    channelId,
    count: users.length,
    users,
  });
}

function stagePayload(room: RoomState) {
  return {
    channelId: room.channelId,
    ownerId: room.ownerId,
    seats: room.seats,
    queue: room.queue.map((q, i) => ({ ...q, position: i + 1 })),
    online: channelOnline(room.channelId),
  };
}

function broadcastStage(channelId: string) {
  const room = stageRooms.get(channelId);
  if (room) ioInstance?.to(`channel:${channelId}`).emit("stage state", stagePayload(room));
}

function seatUser(room: RoomState, u: any, index: number, ambient = false): Seat {
  return {
    index,
    userId: u.id,
    nickname: u.nickname,
    vipTier: u.vipTier ?? "free",
    level: u.level ?? 1,
    muted: false,
    speaking: false,
    handRaised: false,
    ambient,
    equippedCharm: u.equippedCharm ?? null,
    equippedFrame: u.equippedFrame ?? null,
  };
}

function findSeat(room: RoomState, userId: string) {
  return room.seats.find((s) => s?.userId === userId) ?? null;
}

function removeFromStage(room: RoomState, userId: string) {
  let changed = false;
  for (let i = 0; i < room.seats.length; i++) {
    if (room.seats[i]?.userId === userId) {
      room.seats[i] = null;
      changed = true;
    }
  }
  const before = room.queue.length;
  room.queue = room.queue.filter((q) => q.userId !== userId);
  if (room.queue.length !== before) changed = true;
  return changed;
}

function promoteNext(room: RoomState) {
  const next = room.queue.shift();
  if (!next) return false;
  const empty = room.seats.findIndex((s, i) => i > 0 && !s);
  if (empty === -1) {
    room.queue.unshift(next);
    return false;
  }
  room.seats[empty] = seatUser(room, next, empty);
  return true;
}

async function buildRoom(channelId: string): Promise<RoomState> {
  const channel = await prisma.channel.findUnique({
    where: { id: channelId },
    include: {
      owner: true,
      members: { include: { user: true }, orderBy: { joinedAt: "asc" } },
    },
  });
  if (!channel) throw new Error("not found");
  const room: RoomState = {
    channelId,
    ownerId: channel.ownerId,
    seats: Array.from({ length: SEAT_COUNT }, () => null),
    queue: [],
  };
  room.seats[0] = seatUser(room, channel.owner, 0, true);
  let slot = 1;
  for (const m of channel.members) {
    if (slot >= 4) break;
    if (m.userId === channel.ownerId) continue;
    room.seats[slot] = seatUser(room, m.user, slot, true);
    slot += 1;
  }
  return room;
}

async function ensureRoom(channelId: string) {
  const existing = stageRooms.get(channelId);
  if (existing) return existing;
  let pending = roomPromises.get(channelId);
  if (!pending) {
    pending = buildRoom(channelId).then((room) => {
      stageRooms.set(channelId, room);
      roomPromises.delete(channelId);
      return room;
    });
    roomPromises.set(channelId, pending);
  }
  return pending;
}

async function joinChannel(channelId: string, userId: string) {
  const channel = await prisma.channel.findUnique({ where: { id: channelId } });
  if (!channel) throw new Error("not found");
  const user = await getUserById(userId);
  if (channel.isVipOnly && !isVip(user)) throw new Error("VIP only channel");
  const exists = await prisma.channelMember.findUnique({
    where: { channelId_userId: { channelId, userId } },
  });
  if (!exists) {
    await prisma.channelMember.create({
      data: {
        channelId,
        userId,
        role: channel.ownerId === userId ? "owner" : "member",
        micQueuePosition: isVip(user) ? 1 : 100,
      },
    });
  }
  return channel;
}

function missionMetricValue(progress: Record<string, number>, metric: string) {
  return progress[metric] ?? 0;
}

async function progressFor(userId: string) {
  const [messages, channels, gifts, user] = await Promise.all([
    prisma.message.count({ where: { senderId: userId } }),
    prisma.channelMember.count({ where: { userId } }),
    prisma.gift.count({ where: { fromId: userId } }),
    prisma.user.findUnique({ where: { id: userId }, select: { reputationPoints: true } }),
  ]);
  return {
    messages,
    channels,
    gifts,
    reputation: user?.reputationPoints ?? 0,
  } as Record<string, number>;
}

// ---------------------------------------------------------------- auth
register("auth register", async (ctx, p) => {
  const email = String(p?.email ?? "").trim().toLowerCase();
  const password = String(p?.password ?? "");
  const nickname = String(p?.nickname ?? "").trim();
  if (!email || !password || !nickname) throw new Error("missing fields");
  if (nickname.length < 2) throw new Error("nickname too short");
  if (password.length < 6) throw new Error("password must be at least 6 characters");
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) throw new Error("email already registered");
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(password),
      nickname,
      vipTier: "free",
      credits: 1000,
      bio: "New to the pack.",
    },
  });
  ctx.userId = user.id;
  ctx.user = user;
  ctx.socket.join(`user:${user.id}`);
  addOnline(user);
  return { user: toUserDto(user), token: signToken(user.id) };
});

register("auth login", async (ctx, p) => {
  const email = String(p?.email ?? "").trim().toLowerCase();
  const password = String(p?.password ?? "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error("invalid email or password");
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) throw new Error("invalid email or password");
  ctx.userId = user.id;
  ctx.user = user;
  ctx.socket.join(`user:${user.id}`);
  addOnline(user);
  return { user: toUserDto(user), token: signToken(user.id) };
});

// ---------------------------------------------------------------- users
register("user get", async (ctx) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const u = await getUserById(ctx.userId);
  if (!u) throw new Error("not found");
  return toUserDto(u);
});

register("user get by id", async (ctx, p) => {
  const u = await prisma.user.findUnique({
    where: { id: p.id },
    include: {
      _count: {
        select: {
          followers: true,
          following: true,
          giftsReceived: true,
          memberships: true,
          ownedChannels: true,
          messages: true,
        },
      },
    },
  });
  if (!u) throw new Error("not found");
  const isSelf = ctx.userId === u.id;
  const [isFollowing, isContact, recentGifts, ownedChannels] = await Promise.all([
    ctx.userId
      ? prisma.follow.findUnique({
          where: { followerId_followingId: { followerId: ctx.userId, followingId: u.id } },
        })
      : null,
    ctx.userId
      ? prisma.contact.findUnique({
          where: { ownerId_contactId: { ownerId: ctx.userId, contactId: u.id } },
        })
      : null,
    prisma.gift.findMany({
      where: { toId: u.id },
      include: { from: true, channel: true },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.channel.findMany({ where: { ownerId: u.id }, take: 6, orderBy: { consumerCount: "desc" } }),
  ]);
  return {
    ...publicUser(u),
    email: isSelf ? u.email : null,
    credits: isSelf ? u.credits : null,
    counts: u._count,
    isFollowing: Boolean(isFollowing),
    isContact: Boolean(isContact),
    recentGifts: recentGifts.map((g) => ({
      id: g.id,
      charmId: g.charmId,
      amount: g.amount,
      createdAt: g.createdAt.toISOString(),
      from: publicUser(g.from),
      channelName: g.channel?.name ?? null,
    })),
    ownedChannels: ownedChannels.map((c) => mapChannel(c, { online: channelOnline(c.id) })),
    online: online.has(u.id),
  };
});

register("user update", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const data: any = {};
  if (typeof p?.nickname === "string") {
    const nickname = p.nickname.trim();
    if (nickname.length < 2) throw new Error("nickname too short");
    data.nickname = nickname;
  }
  if (typeof p?.bio === "string") data.bio = p.bio.slice(0, 240);
  if (typeof p?.avatarUrl === "string") data.avatarUrl = p.avatarUrl || null;
  const u = await prisma.user.update({ where: { id: ctx.userId }, data });
  return toUserDto(u);
});

register("user upgrade vip", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const tier = p?.tier === "premium" ? "premium" : "vip";
  const cost = tier === "premium" ? 5000 : 1000;
  const u = await getUserById(ctx.userId);
  if (!u) throw new Error("not found");
  if (u.vipTier === "premium" || (u.vipTier === "vip" && tier === "vip")) {
    throw new Error(`you already have ${u.vipTier} access`);
  }
  if (u.credits < cost) throw new Error("not enough credits — top up in the Store");
  const updated = await prisma.user.update({
    where: { id: ctx.userId },
    data: {
      vipTier: tier,
      credits: { decrement: cost },
      reputationPoints: { increment: Math.floor(cost / 2) },
    },
  });
  return { user: toUserDto(updated), cost };
});

register("user inventory", async (ctx) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  return prisma.userItem.findMany({ where: { userId: ctx.userId }, orderBy: { createdAt: "desc" } });
});

register("user equip item", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const item = await prisma.userItem.findUnique({
    where: { userId_itemId: { userId: ctx.userId, itemId: p.itemId } },
  });
  if (!item) throw new Error("you do not own this item");
  const user = await prisma.$transaction(async (tx) => {
    await tx.userItem.updateMany({ where: { userId: ctx.userId!, kind: item.kind }, data: { equipped: false } });
    await tx.userItem.update({ where: { id: item.id }, data: { equipped: true } });
    const data: any = {};
    if (item.kind === "charm") data.equippedCharm = item.itemId;
    if (item.kind === "frame") data.equippedFrame = item.itemId;
    return tx.user.update({ where: { id: ctx.userId! }, data });
  });
  const items = await prisma.userItem.findMany({ where: { userId: ctx.userId }, orderBy: { createdAt: "desc" } });
  return { user: toUserDto(user), items };
});

// ---------------------------------------------------------------- channels
register("channel list", async (ctx, p) => {
  const u = ctx.userId ? await getUserById(ctx.userId) : null;
  const vip = isVip(u);
  const where: any = {};
  if (p?.category && p.category !== "all") where.category = p.category;
  if (p?.q) {
    where.OR = [
      { name: { contains: p.q, mode: "insensitive" } },
      { description: { contains: p.q, mode: "insensitive" } },
      { tags: { contains: p.q, mode: "insensitive" } },
    ];
  }
  if (!vip) where.isVipOnly = false;
  const channels = await prisma.channel.findMany({
    where,
    include: {
      owner: true,
      _count: { select: { members: true } },
      messages: { take: 1, orderBy: { createdAt: "desc" }, include: { sender: true } },
    },
    orderBy: [{ consumerCount: "desc" }, { createdAt: "desc" }],
  });
  const memberships = ctx.userId
    ? await prisma.channelMember.findMany({ where: { userId: ctx.userId }, select: { channelId: true } })
    : [];
  const memberSet = new Set(memberships.map((m) => m.channelId));
  return channels.map((c) => mapChannel(c, { isMember: memberSet.has(c.id), online: channelOnline(c.id) }));
});

register("channel mine", async (ctx) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const channels = await prisma.channel.findMany({
    where: { members: { some: { userId: ctx.userId } } },
    include: {
      owner: true,
      _count: { select: { members: true } },
      messages: { take: 1, orderBy: { createdAt: "desc" }, include: { sender: true } },
    },
    orderBy: { consumerCount: "desc" },
  });
  return channels.map((c) => mapChannel(c, { isMember: true, online: channelOnline(c.id) }));
});

register("channel get", async (ctx, p) => {
  const c = await prisma.channel.findUnique({
    where: { id: p.id },
    include: {
      owner: true,
      _count: { select: { members: true, messages: true } },
      messages: { take: 1, orderBy: { createdAt: "desc" }, include: { sender: true } },
    },
  });
  if (!c) throw new Error("not found");
  if (c.isVipOnly) {
    const u = ctx.userId ? await getUserById(ctx.userId) : null;
    if (!isVip(u)) throw new Error("VIP only channel");
  }
  const member = ctx.userId
    ? await prisma.channelMember.findUnique({
        where: { channelId_userId: { channelId: c.id, userId: ctx.userId } },
      })
    : null;
  return mapChannel(c, { isMember: Boolean(member), online: channelOnline(c.id) });
});

register("channel create", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const u = await getUserById(ctx.userId);
  const name = String(p?.name ?? "").trim();
  if (name.length < 3) throw new Error("channel name must be at least 3 characters");
  const isVipOnly = Boolean(p?.isVipOnly) && isVip(u);
  const vipLounge = Boolean(p?.vipLounge) && isVip(u);
  const tags = Array.isArray(p?.tags) ? p.tags.join(",") : String(p?.tags ?? "");
  const c = await prisma.channel.create({
    data: {
      name,
      description: String(p?.description ?? "").slice(0, 240),
      ownerId: ctx.userId,
      category: p?.category ?? "other",
      cover: p?.cover ?? "aurora",
      tags,
      language: p?.language ?? "en",
      isVipOnly,
      vipLounge,
      verificationTier: isVip(u) ? "verified" : "none",
      subscriptionTier: isVip(u) ? "premium" : "regular",
      rules: String(p?.rules ?? "").slice(0, 500),
    },
  });
  await prisma.channelMember.create({
    data: { channelId: c.id, userId: ctx.userId, role: "owner", micQueuePosition: 0 },
  });
  return mapChannel({ ...c, owner: u, _count: { members: 1 } }, { isMember: true, online: 0 });
});

register("channel update", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const c = await prisma.channel.findUnique({ where: { id: p.id } });
  if (!c) throw new Error("not found");
  if (c.ownerId !== ctx.userId) throw new Error("only the owner can edit this channel");
  const data: any = {};
  if (typeof p?.description === "string") data.description = p.description.slice(0, 240);
  if (typeof p?.category === "string") data.category = p.category;
  if (typeof p?.cover === "string") data.cover = p.cover;
  if (typeof p?.pinnedMessage === "string") data.pinnedMessage = p.pinnedMessage.slice(0, 200);
  if (typeof p?.rules === "string") data.rules = p.rules.slice(0, 500);
  if (Array.isArray(p?.tags)) data.tags = p.tags.join(",");
  if (typeof p?.tags === "string") data.tags = p.tags;
  const updated = await prisma.channel.update({
    where: { id: p.id },
    data,
    include: { owner: true, _count: { select: { members: true } } },
  });
  return mapChannel(updated, { isMember: true, online: channelOnline(updated.id) });
});

register("channel join", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const channel = await joinChannel(p.id, ctx.userId);
  return { ok: true, channelId: channel.id };
});

register("channel leave", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  await prisma.channelMember.deleteMany({ where: { channelId: p.id, userId: ctx.userId } });
  return { ok: true };
});

register("channel members", async (ctx, p) => {
  const c = await prisma.channel.findUnique({ where: { id: p.id } });
  if (!c) throw new Error("not found");
  if (c.isVipOnly) {
    const u = ctx.userId ? await getUserById(ctx.userId) : null;
    if (!isVip(u)) throw new Error("VIP only channel");
  }
  const members = await prisma.channelMember.findMany({
    where: { channelId: p.id },
    include: { user: true },
    orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
  });
  return members.map((m) => ({
    id: m.user.id,
    nickname: m.user.nickname,
    avatarUrl: m.user.avatarUrl,
    vipTier: m.user.vipTier,
    level: m.user.level,
    reputationPoints: m.user.reputationPoints,
    equippedCharm: m.user.equippedCharm,
    equippedFrame: m.user.equippedFrame,
    role: m.role,
    joinedAt: m.joinedAt.toISOString(),
    online: online.has(m.user.id),
  }));
});

register("channel kpis", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const u = await getUserById(ctx.userId);
  if (!isVip(u)) throw new Error("VIP only analytics");
  const c = await prisma.channel.findUnique({
    where: { id: p.id },
    include: { _count: { select: { members: true, messages: true } } },
  });
  if (!c) throw new Error("not found");
  const dayAgo = new Date(Date.now() - 86_400_000);
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const [vipMembers, gifts, recentMessages, newMembers] = await Promise.all([
    prisma.channelMember.count({
      where: { channelId: p.id, user: { vipTier: { in: ["vip", "premium"] } } },
    }),
    prisma.gift.findMany({
      where: { channelId: p.id, createdAt: { gte: weekAgo } },
      include: { from: true, to: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.message.findMany({
      where: { channelId: p.id, createdAt: { gte: weekAgo } },
      select: { createdAt: true, senderId: true },
    }),
    prisma.channelMember.count({ where: { channelId: p.id, joinedAt: { gte: weekAgo } } }),
  ]);
  const messages24h = recentMessages.filter((m) => m.createdAt >= dayAgo).length;
  const activeMembers = new Set(
    recentMessages.filter((m) => m.createdAt >= dayAgo).map((m) => m.senderId),
  ).size;
  const giftTotals = new Map<string, { nickname: string; amount: number }>();
  const receiveTotals = new Map<string, { nickname: string; amount: number }>();
  for (const g of gifts) {
    const from = giftTotals.get(g.fromId) ?? { nickname: g.from.nickname, amount: 0 };
    from.amount += g.amount;
    giftTotals.set(g.fromId, from);
    const to = receiveTotals.get(g.toId) ?? { nickname: g.to.nickname, amount: 0 };
    to.amount += g.amount;
    receiveTotals.set(g.toId, to);
  }
  const topGifters = [...giftTotals.values()].sort((a, b) => b.amount - a.amount).slice(0, 3);
  const topReceivers = [...receiveTotals.values()].sort((a, b) => b.amount - a.amount).slice(0, 3);
  const histogram = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.now() - (6 - i) * 86_400_000);
    const key = day.toISOString().slice(0, 10);
    return {
      date: key,
      label: day.toLocaleDateString(undefined, { weekday: "short" }),
      count: recentMessages.filter((m) => m.createdAt.toISOString().slice(0, 10) === key).length,
    };
  });
  return {
    memberCount: c._count.members,
    messageCount: c._count.messages,
    vipMemberCount: vipMembers,
    vipConversionRate: c._count.members ? vipMembers / c._count.members : 0,
    broadcasterCount: c.broadcasterCount,
    consumerCount: c.consumerCount + channelOnline(c.id),
    online: channelOnline(c.id),
    giftCount: gifts.length,
    giftCredits: gifts.reduce((sum, g) => sum + g.amount, 0),
    messages24h,
    activeMembers24h: activeMembers,
    newMembers7d: newMembers,
    topGifters,
    topReceivers,
    histogram,
  };
});

// ---------------------------------------------------------------- messages
register("message list", async (ctx, p) => {
  const c = await prisma.channel.findUnique({ where: { id: p.channelId } });
  if (!c) throw new Error("not found");
  if (c.isVipOnly) {
    const u = ctx.userId ? await getUserById(ctx.userId) : null;
    if (!isVip(u)) throw new Error("VIP only channel");
  }
  const msgs = await prisma.message.findMany({
    where: { channelId: p.channelId },
    include: { sender: true },
    orderBy: { createdAt: "desc" },
    take: Math.min(Number(p?.limit ?? 80), 120),
  });
  return msgs.reverse().map(messageDto);
});

register("message send", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const body = String(p?.body ?? "").trim();
  if (!body) throw new Error("empty message");
  if (body.length > 500) throw new Error("message too long (500 characters max)");
  const u = await getUserById(ctx.userId);
  const c = await prisma.channel.findUnique({ where: { id: p.channelId } });
  if (!c) throw new Error("not found");
  if (c.isVipOnly && !isVip(u)) throw new Error("VIP only channel");
  if (c.vipLounge && !isVip(u)) throw new Error("VIP lounge — members only");
  const now = Date.now();
  const last = lastMessageAt.get(ctx.userId) ?? 0;
  const cooldown = isVip(u) ? 200 : 600;
  if (now - last < cooldown) throw new Error("slow down a little");
  lastMessageAt.set(ctx.userId, now);
  const msg = await prisma.message.create({
    data: { channelId: p.channelId, senderId: ctx.userId, type: "text", body },
    include: { sender: true },
  });
  const dto = messageDto(msg);
  ioInstance?.to(`channel:${p.channelId}`).emit("message new", dto);
  return dto;
});

// ---------------------------------------------------------------- stage
register("stage get", async (ctx, p) => {
  const room = await ensureRoom(p.channelId);
  return stagePayload(room);
});

register("stage join", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const room = await ensureRoom(p.channelId);
  const u = await getUserById(ctx.userId);
  if (!u) throw new Error("not found");
  const existing = findSeat(room, ctx.userId);
  if (existing) {
    existing.ambient = false;
    broadcastStage(p.channelId);
    return { ...stagePayload(room), seated: true, queuePosition: 0 };
  }
  room.queue = room.queue.filter((q) => q.userId !== ctx.userId);
  const isOwner = room.ownerId === ctx.userId;
  const empty = room.seats.findIndex((s, i) => !s && (isOwner || i > 0));
  const vipWaiting = room.queue.some((q) => q.vipTier !== "free");
  if (empty !== -1 && !(vipWaiting && !isVip(u))) {
    room.seats[empty] = seatUser(room, u, empty);
    broadcastStage(p.channelId);
    return { ...stagePayload(room), seated: true, queuePosition: 0 };
  }
  if (isVip(u)) {
    const ambientIndex = room.seats.findIndex((s, i) => i > 0 && s?.ambient);
    if (ambientIndex !== -1) {
      room.seats[ambientIndex] = seatUser(room, u, ambientIndex);
      broadcastStage(p.channelId);
      return { ...stagePayload(room), seated: true, queuePosition: 0 };
    }
    room.queue.unshift({
      userId: u.id,
      nickname: u.nickname,
      vipTier: u.vipTier,
      level: u.level,
      requestedAt: Date.now(),
    });
  } else {
    room.queue.push({
      userId: u.id,
      nickname: u.nickname,
      vipTier: u.vipTier,
      level: u.level,
      requestedAt: Date.now(),
    });
  }
  broadcastStage(p.channelId);
  const position = room.queue.findIndex((q) => q.userId === ctx.userId) + 1;
  return { ...stagePayload(room), seated: false, queuePosition: position };
});

register("stage leave", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const room = await ensureRoom(p.channelId);
  removeFromStage(room, ctx.userId);
  promoteNext(room);
  broadcastStage(p.channelId);
  return { ...stagePayload(room), seated: false, queuePosition: 0 };
});

register("stage mute", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const room = await ensureRoom(p.channelId);
  const seat = findSeat(room, ctx.userId);
  if (!seat) throw new Error("you are not on stage");
  seat.muted = Boolean(p?.muted);
  if (seat.muted) seat.speaking = false;
  broadcastStage(p.channelId);
  return { ok: true, muted: seat.muted };
});

register("stage speaking", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const room = await ensureRoom(p.channelId);
  const seat = findSeat(room, ctx.userId);
  if (!seat) return { ok: false };
  seat.speaking = Boolean(p?.speaking) && !seat.muted;
  broadcastStage(p.channelId);
  return { ok: true };
});

register("stage hand", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const room = await ensureRoom(p.channelId);
  const seat = findSeat(room, ctx.userId);
  if (seat) {
    seat.handRaised = Boolean(p?.raised);
    broadcastStage(p.channelId);
    return { ok: true, handRaised: seat.handRaised };
  }
  const queued = room.queue.find((q) => q.userId === ctx.userId);
  if (queued) {
    room.queue = room.queue.filter((q) => q.userId !== ctx.userId);
    broadcastStage(p.channelId);
    return { ok: true, queued: false };
  }
  const u = await getUserById(ctx.userId);
  room.queue.push({
    userId: ctx.userId,
    nickname: u!.nickname,
    vipTier: u!.vipTier,
    level: u!.level,
    requestedAt: Date.now(),
  });
  broadcastStage(p.channelId);
  return { ok: true, queued: true };
});

register("stage promote", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const room = await ensureRoom(p.channelId);
  if (room.ownerId !== ctx.userId) throw new Error("only the host can promote");
  const entry = room.queue.find((q) => q.userId === p.userId);
  if (!entry) throw new Error("user is not in the queue");
  const empty = room.seats.findIndex((s, i) => i > 0 && !s);
  if (empty === -1) throw new Error("stage is full");
  room.queue = room.queue.filter((q) => q.userId !== p.userId);
  room.seats[empty] = seatUser(room, entry, empty);
  broadcastStage(p.channelId);
  return stagePayload(room);
});

register("stage remove", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const room = await ensureRoom(p.channelId);
  if (room.ownerId !== ctx.userId) throw new Error("only the host can remove speakers");
  if (p.userId === room.ownerId) throw new Error("cannot remove the host");
  removeFromStage(room, p.userId);
  promoteNext(room);
  broadcastStage(p.channelId);
  return stagePayload(room);
});

// ---------------------------------------------------------------- reactions
register("reaction send", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const allowed = ["❤️", "🔥", "😂", "👏", "🎉", "😮", "💯", "🌹"];
  const emoji = allowed.includes(p?.emoji) ? p.emoji : "❤️";
  const u = await getUserById(ctx.userId);
  const payload = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    channelId: p.channelId,
    emoji,
    userId: ctx.userId,
    nickname: u?.nickname ?? "Someone",
    createdAt: new Date().toISOString(),
  };
  ioInstance?.to(`channel:${p.channelId}`).emit("reaction new", payload);
  return { ok: true };
});

// ---------------------------------------------------------------- gifts
register("gift catalog", async () => CHARMS);

register("gift send", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const charm = CHARMS.find((c) => c.id === p?.charmId);
  if (!charm) throw new Error("unknown gift");
  if (p?.toUserId === ctx.userId) throw new Error("you cannot gift yourself");
  const result = await prisma.$transaction(async (tx) => {
    const sender = await tx.user.findUnique({ where: { id: ctx.userId! } });
    if (!sender) throw new Error("not found");
    if (sender.credits < charm.price) throw new Error("not enough credits — top up in the Store");
    const target = await tx.user.findUnique({ where: { id: p.toUserId } });
    if (!target) throw new Error("recipient not found");
    const updatedSender = await tx.user.update({
      where: { id: sender.id },
      data: { credits: { decrement: charm.price } },
    });
    await tx.user.update({
      where: { id: target.id },
      data: { reputationPoints: { increment: Math.max(1, Math.floor(charm.price / 2)) } },
    });
    const gift = await tx.gift.create({
      data: {
        fromId: sender.id,
        toId: target.id,
        channelId: p?.channelId ?? null,
        charmId: charm.id,
        amount: charm.price,
      },
    });
    let message: any = null;
    if (p?.channelId) {
      message = await tx.message.create({
        data: {
          channelId: p.channelId,
          senderId: sender.id,
          type: "gift",
          body: `${charm.emoji} ${sender.nickname} sent ${charm.name} to ${target.nickname}`,
        },
        include: { sender: true },
      });
    }
    return { sender: updatedSender, target, gift, message };
  });
  const giftDto = {
    id: result.gift.id,
    charmId: charm.id,
    charm,
    amount: charm.price,
    createdAt: result.gift.createdAt.toISOString(),
    from: publicUser(result.sender),
    to: publicUser(result.target),
    channelId: result.gift.channelId,
  };
  if (p?.channelId) {
    ioInstance?.to(`channel:${p.channelId}`).emit("gift new", giftDto);
    if (result.message) ioInstance?.to(`channel:${p.channelId}`).emit("message new", messageDto(result.message));
  }
  ioInstance?.to(`user:${p.toUserId}`).emit("notification new", {
    type: "gift",
    text: `${result.sender.nickname} sent you a ${charm.name} ${charm.emoji}`,
    actor: publicUser(result.sender),
    createdAt: new Date().toISOString(),
  });
  return { ok: true, charm, credits: result.sender.credits, gift: giftDto };
});

register("gift leaderboard", async (_ctx, p) => {
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const where: any = {};
  if (p?.channelId) where.channelId = p.channelId;
  if (p?.period === "week") where.createdAt = { gte: weekAgo };
  const [senderGroups, receiverGroups] = await Promise.all([
    prisma.gift.groupBy({
      by: ["fromId"],
      where,
      _sum: { amount: true },
      _count: { _all: true },
      orderBy: { _sum: { amount: "desc" } },
      take: 5,
    }),
    prisma.gift.groupBy({
      by: ["toId"],
      where,
      _sum: { amount: true },
      _count: { _all: true },
      orderBy: { _sum: { amount: "desc" } },
      take: 5,
    }),
  ]);
  const ids = [...senderGroups.map((g) => g.fromId), ...receiverGroups.map((g) => g.toId)];
  const users = await prisma.user.findMany({ where: { id: { in: ids } } });
  const userMap = new Map(users.map((u) => [u.id, u]));
  const decorate = (g: any, idKey: string) => {
    const u = userMap.get(g[idKey]);
    return {
      userId: g[idKey],
      nickname: u?.nickname ?? "Unknown",
      vipTier: u?.vipTier ?? "free",
      level: u?.level ?? 1,
      equippedCharm: u?.equippedCharm ?? null,
      equippedFrame: u?.equippedFrame ?? null,
      credits: g._sum.amount ?? 0,
      count: g._count._all,
    };
  };
  return {
    topGifters: senderGroups.map((g) => decorate(g, "fromId")),
    topReceivers: receiverGroups.map((g) => decorate(g, "toId")),
    totalCredits: senderGroups.reduce((sum, g) => sum + (g._sum.amount ?? 0), 0),
  };
});

register("gift recent", async (_ctx, p) => {
  const gifts = await prisma.gift.findMany({
    where: p?.channelId ? { channelId: p.channelId } : {},
    include: { from: true, to: true },
    orderBy: { createdAt: "desc" },
    take: 12,
  });
  return gifts.map((g) => ({
    id: g.id,
    charmId: g.charmId,
    charm: charmById(g.charmId),
    amount: g.amount,
    createdAt: g.createdAt.toISOString(),
    from: publicUser(g.from),
    to: publicUser(g.to),
  }));
});

// ---------------------------------------------------------------- follows
register("follow add", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  if (ctx.userId === p.userId) throw new Error("you cannot follow yourself");
  const target = await prisma.user.findUnique({ where: { id: p.userId } });
  if (!target) throw new Error("user not found");
  await prisma.follow.upsert({
    where: { followerId_followingId: { followerId: ctx.userId, followingId: p.userId } },
    update: {},
    create: { followerId: ctx.userId, followingId: p.userId },
  });
  const [followers, me] = await Promise.all([
    prisma.follow.count({ where: { followingId: p.userId } }),
    getUserById(ctx.userId),
  ]);
  ioInstance?.to(`user:${p.userId}`).emit("notification new", {
    type: "follow",
    text: `${me?.nickname ?? "Someone"} started following you`,
    actor: me ? publicUser(me) : null,
    createdAt: new Date().toISOString(),
  });
  return { ok: true, isFollowing: true, followers };
});

register("follow delete", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  await prisma.follow.deleteMany({ where: { followerId: ctx.userId, followingId: p.userId } });
  const followers = await prisma.follow.count({ where: { followingId: p.userId } });
  return { ok: true, isFollowing: false, followers };
});

register("follow list", async (ctx) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const follows = await prisma.follow.findMany({
    where: { followerId: ctx.userId },
    include: { following: true },
    orderBy: { createdAt: "desc" },
  });
  return follows.map((f) => ({ ...publicUser(f.following), online: online.has(f.followingId), since: f.createdAt.toISOString() }));
});

register("follow count", async (ctx, p) => {
  const userId = p?.userId ?? ctx.userId;
  if (!userId) return { followers: 0, following: 0 };
  const [followers, following] = await Promise.all([
    prisma.follow.count({ where: { followingId: userId } }),
    prisma.follow.count({ where: { followerId: userId } }),
  ]);
  return { followers, following };
});

register("follow status", async (ctx, p) => {
  if (!ctx.userId) return { isFollowing: false };
  const f = await prisma.follow.findUnique({
    where: { followerId_followingId: { followerId: ctx.userId, followingId: p.userId } },
  });
  return { isFollowing: Boolean(f) };
});

// ---------------------------------------------------------------- contacts
register("contact add", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  if (ctx.userId === p.userId) throw new Error("that is you");
  await prisma.contact.upsert({
    where: { ownerId_contactId: { ownerId: ctx.userId, contactId: p.userId } },
    update: {},
    create: { ownerId: ctx.userId, contactId: p.userId },
  });
  return { ok: true };
});

register("contact delete", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  await prisma.contact.deleteMany({ where: { ownerId: ctx.userId, contactId: p.userId } });
  return { ok: true };
});

register("contact list", async (ctx) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const contacts = await prisma.contact.findMany({
    where: { ownerId: ctx.userId },
    include: { contact: true },
    orderBy: { createdAt: "desc" },
  });
  return contacts.map((c) => ({
    ...publicUser(c.contact),
    online: online.has(c.contactId),
    since: c.createdAt.toISOString(),
  }));
});

register("contact suggestions", async (ctx) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const contacts = await prisma.contact.findMany({ where: { ownerId: ctx.userId }, select: { contactId: true } });
  const exclude = [ctx.userId, ...contacts.map((c) => c.contactId)];
  const users = await prisma.user.findMany({
    where: { id: { notIn: exclude } },
    orderBy: { reputationPoints: "desc" },
    take: 6,
  });
  return users.map((u) => ({ ...publicUser(u), online: online.has(u.id) }));
});

// ---------------------------------------------------------------- missions
register("mission categories", async () => [
  { id: "all", label: "All", icon: "✨" },
  { id: "daily", label: "Daily", icon: "☀️" },
  { id: "challenge", label: "Challenges", icon: "🏆" },
  { id: "vip", label: "VIP", icon: "👑" },
]);

register("mission list", async (ctx) => {
  const missions = await prisma.mission.findMany({ orderBy: { sortOrder: "asc" } });
  const claimed = ctx.userId
    ? await prisma.missionClaim.findMany({ where: { userId: ctx.userId } })
    : [];
  const claimedIds = new Set(claimed.map((c) => c.missionId));
  const progress = ctx.userId ? await progressFor(ctx.userId) : {};
  return missions.map((m) => {
    const raw = missionMetricValue(progress, m.metric);
    return {
      ...m,
      progress: Math.min(raw, m.target),
      rawProgress: raw,
      completed: raw >= m.target,
      claimed: claimedIds.has(m.id),
    };
  });
});

register("mission get", async (_ctx, p) => prisma.mission.findUnique({ where: { id: p.id } }));

register("mission claim", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const m = await prisma.mission.findUnique({ where: { id: p.missionId } });
  if (!m) throw new Error("not found");
  if (m.categoryId === "vip") {
    const u = await getUserById(ctx.userId);
    if (!isVip(u)) throw new Error("VIP only mission");
  }
  const exists = await prisma.missionClaim.findUnique({
    where: { userId_missionId: { userId: ctx.userId, missionId: m.id } },
  });
  if (exists) throw new Error("already claimed");
  const progress = await progressFor(ctx.userId);
  if (missionMetricValue(progress, m.metric) < m.target) throw new Error("mission not complete yet");
  await prisma.missionClaim.create({ data: { userId: ctx.userId, missionId: m.id } });
  const u = await prisma.user.update({
    where: { id: ctx.userId },
    data: { reputationPoints: { increment: m.reward } },
  });
  const level = Math.max(u.level, Math.floor(u.reputationPoints / 1000) + 1);
  const updated = level !== u.level
    ? await prisma.user.update({ where: { id: u.id }, data: { level } })
    : u;
  return { ok: true, reward: m.reward, reputationPoints: updated.reputationPoints, level: updated.level, user: toUserDto(updated) };
});

register("mission summary", async (ctx) => {
  const missions = await prisma.mission.findMany();
  const claims = ctx.userId
    ? await prisma.missionClaim.findMany({ where: { userId: ctx.userId }, orderBy: { claimedAt: "desc" } })
    : [];
  const claimedIds = new Set(claims.map((c) => c.missionId));
  const progress = ctx.userId ? await progressFor(ctx.userId) : {};
  const completed = missions.filter((m) => missionMetricValue(progress, m.metric) >= m.target).length;
  const claimedMissions = missions.filter((m) => claimedIds.has(m.id));
  const claimedReward = claimedMissions.reduce((sum, m) => sum + m.reward, 0);
  const days = new Set(claims.map((c) => c.claimedAt.toISOString().slice(0, 10)));
  const cursor = new Date();
  if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    total: missions.length,
    claimed: claims.length,
    completed,
    totalReward: missions.reduce((sum, m) => sum + m.reward, 0),
    claimedReward,
    streak,
  };
});

// ---------------------------------------------------------------- store
register("store credit list", async () =>
  prisma.creditPackage.findMany({ orderBy: { sortOrder: "asc" } }),
);

register("store product list", async (ctx) => {
  const products = await prisma.product.findMany({ orderBy: { sortOrder: "asc" } });
  const owned = ctx.userId
    ? await prisma.userItem.findMany({ where: { userId: ctx.userId } })
    : [];
  const ownedSet = new Set(owned.map((i) => i.itemId));
  return products.map((p) => ({ ...p, owned: ownedSet.has(p.id) }));
});

register("store product get", async (_ctx, p) =>
  prisma.product.findUnique({ where: { id: p.id } }),
);

register("store purchase product", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const prod = await prisma.product.findUnique({ where: { id: p.productId } });
  if (!prod) throw new Error("product not found");
  const result = await prisma.$transaction(async (tx) => {
    const u = await tx.user.findUnique({ where: { id: ctx.userId! } });
    if (!u) throw new Error("not found");
    if (u.level < prod.reputationLevelGate) throw new Error(`requires level ${prod.reputationLevelGate}`);
    if (u.credits < prod.priceCredits) throw new Error("not enough credits — top up first");
    const owned = await tx.userItem.findUnique({
      where: { userId_itemId: { userId: u.id, itemId: prod.id } },
    });
    if (owned) throw new Error("you already own this item");
    const updated = await tx.user.update({
      where: { id: u.id },
      data: { credits: { decrement: prod.priceCredits } },
    });
    const item = await tx.userItem.create({
      data: {
        userId: u.id,
        itemId: prod.id,
        kind: prod.kind,
        name: prod.name,
        icon: prod.icon,
      },
    });
    return { user: updated, item };
  });
  return { ok: true, user: toUserDto(result.user), item: result.item };
});

register("store purchase credits", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const pack = await prisma.creditPackage.findUnique({ where: { id: p.packageId } });
  if (!pack) throw new Error("package not found");
  const u = await prisma.user.update({
    where: { id: ctx.userId },
    data: {
      credits: { increment: pack.credits },
      reputationPoints: { increment: pack.repBonus },
    },
  });
  return { ok: true, user: toUserDto(u), credits: pack.credits };
});

// ---------------------------------------------------------------- leaderboard
register("leaderboard top", async (_ctx, p) => {
  const metric = p?.metric ?? "reputation";
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  if (metric === "gifts") {
    const groups = await prisma.gift.groupBy({
      by: ["fromId"],
      where: p?.period === "week" ? { createdAt: { gte: weekAgo } } : {},
      _sum: { amount: true },
      _count: { _all: true },
      orderBy: { _sum: { amount: "desc" } },
      take: 25,
    });
    const users = await prisma.user.findMany({ where: { id: { in: groups.map((g) => g.fromId) } } });
    const map = new Map(users.map((u) => [u.id, u]));
    return groups.map((g, i) => {
      const u = map.get(g.fromId);
      return {
        rank: i + 1,
        userId: g.fromId,
        nickname: u?.nickname ?? "Unknown",
        vipTier: u?.vipTier ?? "free",
        level: u?.level ?? 1,
        reputationPoints: u?.reputationPoints ?? 0,
        equippedCharm: u?.equippedCharm ?? null,
        equippedFrame: u?.equippedFrame ?? null,
        value: g._sum.amount ?? 0,
        count: g._count._all,
      };
    });
  }
  if (metric === "followers") {
    const users = await prisma.user.findMany({
      orderBy: { followers: { _count: "desc" } },
      take: 25,
      include: { _count: { select: { followers: true } } },
    });
    return users.map((u, i) => ({
      rank: i + 1,
      userId: u.id,
      nickname: u.nickname,
      vipTier: u.vipTier,
      level: u.level,
      reputationPoints: u.reputationPoints,
      equippedCharm: u.equippedCharm,
      equippedFrame: u.equippedFrame,
      value: u._count.followers,
    }));
  }
  if (metric === "messages") {
    const groups = await prisma.message.groupBy({
      by: ["senderId"],
      _count: { _all: true },
      orderBy: { _count: { senderId: "desc" } },
      take: 25,
    });
    const users = await prisma.user.findMany({ where: { id: { in: groups.map((g) => g.senderId) } } });
    const map = new Map(users.map((u) => [u.id, u]));
    return groups.map((g, i) => {
      const u = map.get(g.senderId);
      return {
        rank: i + 1,
        userId: g.senderId,
        nickname: u?.nickname ?? "Unknown",
        vipTier: u?.vipTier ?? "free",
        level: u?.level ?? 1,
        reputationPoints: u?.reputationPoints ?? 0,
        equippedCharm: u?.equippedCharm ?? null,
        equippedFrame: u?.equippedFrame ?? null,
        value: g._count._all,
      };
    });
  }
  const users = await prisma.user.findMany({
    orderBy: { reputationPoints: "desc" },
    take: 25,
  });
  return users.map((u, i) => ({
    rank: i + 1,
    userId: u.id,
    nickname: u.nickname,
    vipTier: u.vipTier,
    level: u.level,
    reputationPoints: u.reputationPoints,
    equippedCharm: u.equippedCharm,
    equippedFrame: u.equippedFrame,
    value: u.reputationPoints,
  }));
});

// ---------------------------------------------------------------- events
register("event list", async () => {
  const events = await prisma.event.findMany({
    include: { host: true, channel: true },
    orderBy: [{ isLive: "desc" }, { startsAt: "asc" }],
  });
  return events.map((e) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    shortDescription: e.description,
    category: e.category,
    cover: e.cover,
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt?.toISOString() ?? null,
    isLive: e.isLive,
    attendees: e.attendees,
    host: publicUser(e.host),
    channelId: e.channelId,
    channelName: e.channel?.name ?? null,
  }));
});

register("event get", async (_ctx, p) => {
  const e = await prisma.event.findUnique({
    where: { id: p.id },
    include: { host: true, channel: true },
  });
  if (!e) throw new Error("not found");
  return {
    id: e.id,
    title: e.title,
    description: e.description,
    category: e.category,
    cover: e.cover,
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt?.toISOString() ?? null,
    isLive: e.isLive,
    attendees: e.attendees,
    host: publicUser(e.host),
    channelId: e.channelId,
    channelName: e.channel?.name ?? null,
  };
});

register("event join", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const e = await prisma.event.findUnique({ where: { id: p.id } });
  if (!e) throw new Error("not found");
  if (e.channelId) await joinChannel(e.channelId, ctx.userId);
  await prisma.event.update({ where: { id: e.id }, data: { attendees: { increment: 1 } } });
  return { ok: true, channelId: e.channelId };
});

// ---------------------------------------------------------------- experiences
const EXPERIENCES = [
  { id: "exp-carrom", displayName: "Carrom", icon: "🎯", description: "Classic board game. Flick, score, trash-talk.", players: "2-4", prize: "500 credits", accent: "amber" },
  { id: "exp-lonoo", displayName: "Lonoo", icon: "🃏", description: "Card game of strategy and suspicious luck.", players: "2-6", prize: "750 credits", accent: "rose" },
  { id: "exp-xo", displayName: "XO Battles", icon: "❌", description: "Tic-tac-toe with a competitive streak.", players: "2", prize: "250 credits", accent: "sky" },
  { id: "exp-goldengoal", displayName: "Golden Goal", icon: "⚽", description: "Fast football trivia and score predictions.", players: "2-8", prize: "1000 credits", accent: "emerald" },
];

register("experience build list", async () => EXPERIENCES);
register("experience build", async (_ctx, p) => {
  const exp = EXPERIENCES.find((e) => e.id === p.experienceId) ?? EXPERIENCES[0];
  return { ...exp, launchUrl: null };
});

// ---------------------------------------------------------------- search
register("search all", async (ctx, p) => {
  const q = String(p?.q ?? "").trim();
  if (!q) return { channels: [], users: [], events: [] };
  const u = ctx.userId ? await getUserById(ctx.userId) : null;
  const vip = isVip(u);
  const [channels, users, events] = await Promise.all([
    prisma.channel.findMany({
      where: {
        AND: [
          vip ? {} : { isVipOnly: false },
          {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
              { tags: { contains: q, mode: "insensitive" } },
            ],
          },
        ],
      },
      include: { owner: true, _count: { select: { members: true } } },
      take: 6,
    }),
    prisma.user.findMany({
      where: { nickname: { contains: q, mode: "insensitive" } },
      take: 6,
    }),
    prisma.event.findMany({
      where: { title: { contains: q, mode: "insensitive" } },
      include: { host: true, channel: true },
      take: 4,
    }),
  ]);
  return {
    channels: channels.map((c) => mapChannel(c, { online: channelOnline(c.id) })),
    users: users.map(publicUser),
    events: events.map((e) => ({
      id: e.id,
      title: e.title,
      category: e.category,
      isLive: e.isLive,
      startsAt: e.startsAt.toISOString(),
      channelId: e.channelId,
      host: publicUser(e.host),
    })),
  };
});

// ---------------------------------------------------------------- notifications
register("notification list", async (ctx) => {
  if (!ctx.userId) return { items: [] };
  const [gifts, follows, banner] = await Promise.all([
    prisma.gift.findMany({
      where: { toId: ctx.userId },
      include: { from: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.follow.findMany({
      where: { followingId: ctx.userId },
      include: { follower: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.setting.findUnique({ where: { key: "banner" } }),
  ]);
  const items: any[] = [];
  for (const g of gifts) {
    const charm = charmById(g.charmId);
    items.push({
      id: `gift-${g.id}`,
      type: "gift",
      text: `${g.from.nickname} sent you a ${charm.name} ${charm.emoji}`,
      createdAt: g.createdAt.toISOString(),
      actor: publicUser(g.from),
    });
  }
  for (const f of follows) {
    items.push({
      id: `follow-${f.id}`,
      type: "follow",
      text: `${f.follower.nickname} started following you`,
      createdAt: f.createdAt.toISOString(),
      actor: publicUser(f.follower),
    });
  }
  if (banner?.value) {
    items.push({
      id: "banner",
      type: "system",
      text: banner.value,
      createdAt: new Date().toISOString(),
      actor: null,
    });
  }
  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return { items: items.slice(0, 20) };
});

// ---------------------------------------------------------------- banner / admin
register("banner get", async () => {
  const row = await prisma.setting.findUnique({ where: { key: "banner" } });
  return { message: row?.value ?? "" };
});

register("admin dashboard get message", async () => {
  const row = await prisma.setting.findUnique({ where: { key: "banner" } });
  return { message: row?.value ?? "Welcome to the pack." };
});

register("admin dashboard update message", async (ctx, p) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const message = String(p?.message ?? "").slice(0, 200);
  await prisma.setting.upsert({
    where: { key: "banner" },
    update: { value: message },
    create: { key: "banner", value: message },
  });
  ioInstance?.emit("banner update", { message });
  return { ok: true, message };
});

register("admin stats", async (ctx) => {
  if (!ctx.userId) throw new Error("unauthenticated");
  const [users, channels, messages, gifts, credits, topChannels, recentUsers] = await Promise.all([
    prisma.user.count(),
    prisma.channel.count(),
    prisma.message.count(),
    prisma.gift.count(),
    prisma.user.aggregate({ _sum: { credits: true } }),
    prisma.channel.findMany({
      include: { _count: { select: { members: true, messages: true } } },
      orderBy: { members: { _count: "desc" } },
      take: 5,
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, nickname: true, vipTier: true, level: true, createdAt: true },
    }),
  ]);
  return {
    users,
    channels,
    messages,
    gifts,
    creditsCirculating: credits._sum.credits ?? 0,
    online: online.size,
    topChannels: topChannels.map((c) => ({
      id: c.id,
      name: c.name,
      members: c._count.members,
      messages: c._count.messages,
    })),
    recentUsers: recentUsers.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() })),
  };
});

register("presence online", async () => ({
  count: online.size,
  users: [...online.values()].map((v) => v.user).slice(0, 24),
}));

// ---------------------------------------------------------------- socket
let ioInstance: IOServer | null = null;

export function attachSocket(httpServer: HttpServer) {
  const io = new IOServer(httpServer, {
    cors: { origin: "*" },
    path: "/socket.io",
  });
  ioInstance = io;

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (token) {
      const payload = verifyToken(token);
      (socket as any).userId = payload?.userId ?? null;
    } else {
      (socket as any).userId = null;
    }
    next();
  });

  io.on("connection", (socket) => {
    const initialUserId = (socket as any).userId as string | null;
    const ctx: Ctx = { userId: initialUserId, socket, user: null };
    (socket as any).data.channels = new Set<string>();
    let closed = false;

    // Resolve the user in the background, but attach every listener synchronously:
    // a client that emits on "connect" would otherwise lose its first packet.
    const ready = (async () => {
      const user = initialUserId ? await getUserById(initialUserId) : null;
      if (closed) return;
      ctx.user = user;
      ctx.userId = user?.id ?? null;
      if (user) {
        socket.join(`user:${user.id}`);
        addOnline(user);
      }
      emitGlobalPresence();
    })();

    socket.on("join room", async (channelId: string) => {
      if (!channelId) return;
      await ready;
      socket.join(`channel:${channelId}`);
      (socket as any).data.channels.add(channelId);
      if (ctx.user) addChannelPresence(channelId, ctx.user);
      broadcastStage(channelId);
    });

    socket.on("leave room", async (channelId: string) => {
      if (!channelId) return;
      await ready;
      socket.leave(`channel:${channelId}`);
      (socket as any).data.channels.delete(channelId);
      if (ctx.userId) {
        const still = removeChannelPresence(channelId, ctx.userId);
        if (!still) {
          const room = stageRooms.get(channelId);
          if (room && removeFromStage(room, ctx.userId)) {
            promoteNext(room);
            broadcastStage(channelId);
          }
        }
      }
    });

    socket.on("request", async (msg: { command: string; payload?: any; reqId: string }) => {
      const { command, payload, reqId } = msg ?? {};
      const fn = handlers[command];
      if (!fn) {
        socket.emit("response", { reqId, error: `unknown command: ${command}` });
        return;
      }
      try {
        await ready;
        const data = await fn(ctx, payload);
        socket.emit("response", { reqId, data });
      } catch (e: any) {
        socket.emit("response", { reqId, error: e?.message ?? String(e) });
      }
    });

    socket.on("disconnect", () => {
      closed = true;
      const channels: Set<string> = (socket as any).data.channels ?? new Set();
      for (const channelId of channels) {
        if (!ctx.userId) continue;
        const still = removeChannelPresence(channelId, ctx.userId);
        if (!still) {
          const room = stageRooms.get(channelId);
          if (room && removeFromStage(room, ctx.userId)) {
            promoteNext(room);
            broadcastStage(channelId);
          }
        }
      }
      if (ctx.userId) removeOnline(ctx.userId);
    });
  });

  return io;
}
