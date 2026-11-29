export type VipTier = "free" | "vip" | "premium";

export interface User {
  id: string;
  nickname: string;
  avatarUrl?: string | null;
  bio?: string;
  vipTier: VipTier;
  reputationPoints: number;
  level: number;
  credits?: number | null;
  equippedCharm?: string | null;
  equippedFrame?: string | null;
  createdAt?: string | null;
  online?: boolean;
}

export interface Channel {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  owner: User | null;
  category: string;
  verificationTier: string;
  subscriptionTier: string;
  isVipOnly: boolean;
  vipLounge: boolean;
  stageEnabled: boolean;
  broadcasterCount: number;
  consumerCount: number;
  memberCount: number;
  cover: string;
  tags: string[];
  language: string;
  pinnedMessage: string | null;
  rules: string;
  isMember: boolean;
  online: number;
  lastMessage: { body: string; nickname: string; createdAt: string } | null;
  createdAt: string;
}

export interface Message {
  id: string;
  channelId: string;
  senderId: string;
  senderNickname: string;
  senderVipTier: VipTier;
  senderLevel: number;
  senderCharm: string | null;
  senderFrame: string | null;
  type: string;
  body: string;
  createdAt: string;
}

export interface StageSeat {
  index: number;
  userId: string;
  nickname: string;
  vipTier: VipTier;
  level: number;
  muted: boolean;
  speaking: boolean;
  handRaised: boolean;
  ambient: boolean;
  equippedCharm: string | null;
  equippedFrame: string | null;
}

export interface StageQueueEntry {
  userId: string;
  nickname: string;
  vipTier: VipTier;
  level: number;
  requestedAt: number;
  position: number;
}

export interface StageState {
  channelId: string;
  ownerId: string;
  seats: (StageSeat | null)[];
  queue: StageQueueEntry[];
  online: number;
  seated?: boolean;
  queuePosition?: number;
}

export interface Charm {
  id: string;
  name: string;
  emoji: string;
  price: number;
  rarity: string;
  description: string;
}

export interface Gift {
  id: string;
  charmId: string;
  charm?: Charm;
  amount: number;
  createdAt: string;
  from: User;
  to: User;
  channelId?: string | null;
}

export interface Mission {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  reward: number;
  target: number;
  metric: string;
  icon: string;
  sortOrder: number;
  progress: number;
  rawProgress: number;
  completed: boolean;
  claimed: boolean;
}

export interface MissionSummary {
  total: number;
  claimed: number;
  completed: number;
  totalReward: number;
  claimedReward: number;
  streak: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  icon: string;
  priceCredits: number;
  reputationLevelGate: number;
  rarity: string;
  kind: string;
  sortOrder: number;
  owned?: boolean;
}

export interface InventoryItem {
  id: string;
  userId: string;
  itemId: string;
  kind: string;
  name: string;
  icon: string;
  equipped: boolean;
  createdAt: string;
}

export interface CreditPackage {
  id: string;
  credits: number;
  priceUsd: number;
  repBonus: number;
  webOnly: boolean;
  label: string;
  badge: string | null;
  sortOrder: number;
}

export interface EventItem {
  id: string;
  title: string;
  description: string;
  shortDescription?: string;
  category: string;
  cover: string;
  startsAt: string;
  endsAt: string | null;
  isLive: boolean;
  attendees: number;
  host: User;
  channelId: string | null;
  channelName: string | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  text: string;
  createdAt: string;
  actor: User | null;
}

export interface LeaderboardRow {
  rank: number;
  userId: string;
  nickname: string;
  vipTier: VipTier;
  level: number;
  reputationPoints: number;
  equippedCharm: string | null;
  equippedFrame: string | null;
  value: number;
  count?: number;
}

export interface ChannelMember {
  id: string;
  nickname: string;
  avatarUrl: string | null;
  vipTier: VipTier;
  level: number;
  reputationPoints: number;
  equippedCharm: string | null;
  equippedFrame: string | null;
  role: string;
  joinedAt: string;
  online: boolean;
}

export interface ChannelKpis {
  memberCount: number;
  messageCount: number;
  vipMemberCount: number;
  vipConversionRate: number;
  broadcasterCount: number;
  consumerCount: number;
  online: number;
  giftCount: number;
  giftCredits: number;
  messages24h: number;
  activeMembers24h: number;
  newMembers7d: number;
  topGifters: { nickname: string; amount: number }[];
  topReceivers: { nickname: string; amount: number }[];
  histogram: { date: string; label: string; count: number }[];
}

export interface Experience {
  id: string;
  displayName: string;
  icon: string;
  description: string;
  players: string;
  prize: string;
  accent: string;
}

export interface UserProfile extends User {
  email: string | null;
  credits: number | null;
  counts: {
    followers: number;
    following: number;
    giftsReceived: number;
    memberships: number;
    ownedChannels: number;
    messages: number;
  };
  isFollowing: boolean;
  isContact: boolean;
  recentGifts: {
    id: string;
    charmId: string;
    amount: number;
    createdAt: string;
    from: User;
    channelName: string | null;
  }[];
  ownedChannels: Channel[];
  online: boolean;
}

export interface SearchResults {
  channels: Channel[];
  users: User[];
  events: {
    id: string;
    title: string;
    category: string;
    isLive: boolean;
    startsAt: string;
    channelId: string | null;
    host: User;
  }[];
}

export function isVip(user?: User | null) {
  return user?.vipTier === "vip" || user?.vipTier === "premium";
}

export function vipLabel(tier?: string | null) {
  if (tier === "premium") return "Premium";
  if (tier === "vip") return "VIP";
  return "Member";
}
