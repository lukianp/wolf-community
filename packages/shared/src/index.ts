export type VipTier = "free" | "vip" | "premium";

export interface User {
  id: string;
  email: string;
  nickname: string;
  avatarUrl: string | null;
  vipTier: VipTier;
  reputationPoints: number;
  level: number;
}

export interface Channel {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  category: string;
  verificationTier: "none" | "verified" | "premium";
  subscriptionTier: "regular" | "channel_plus" | "premium" | "verified";
  isVipOnly: boolean;
  vipLounge: boolean;
  broadcasterCount: number;
  consumerCount: number;
  stageEnabled: boolean;
  memberCount: number;
}

export interface Message {
  id: string;
  channelId: string;
  senderId: string;
  senderNickname: string;
  senderVipTier: VipTier;
  type: "text" | "voice" | "image";
  body: string;
  createdAt: string;
}

export interface Command<T = any> {
  command: string;
  payload?: T;
}

export interface CommandResult<T = any> {
  data?: T;
  error?: string;
}

export const VIP_PERKS = {
  micPriority: true,
  messageRateLimit: 60, // messages per minute (free: 20)
  exclusiveLounge: true,
  vipBadge: true,
  vipGiftBoost: 1.5,
  analyticsAccess: true,
  priorityQueue: true,
} as const;
