import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "./env.js";
import { prisma } from "./db.js";

export type JwtPayload = { userId: string };

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}
export function signToken(userId: string) {
  return jwt.sign({ userId } as JwtPayload, env.jwtSecret, { expiresIn: "30d" });
}
export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, env.jwtSecret) as JwtPayload;
  } catch {
    return null;
  }
}
export async function getUserById(id: string) {
  return prisma.user.findUnique({ where: { id } });
}
export function toUserDto(u: any) {
  return {
    id: u.id,
    email: u.email,
    nickname: u.nickname,
    avatarUrl: u.avatarUrl,
    bio: u.bio ?? "",
    vipTier: u.vipTier,
    reputationPoints: u.reputationPoints,
    level: u.level,
    credits: u.credits ?? 0,
    equippedCharm: u.equippedCharm ?? null,
    equippedFrame: u.equippedFrame ?? null,
    createdAt: u.createdAt?.toISOString?.() ?? u.createdAt ?? null,
  };
}
