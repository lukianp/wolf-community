import Icon from "./Icon";
import { vipLabel, type VipTier } from "../lib/types";

export function VipBadge({ tier, showLabel = true }: { tier?: VipTier | string | null; showLabel?: boolean }) {
  if (!tier || tier === "free") return null;
  const premium = tier === "premium";
  return (
    <span className={premium ? "badge-premium" : "badge-vip"} title={premium ? "Premium member" : "VIP member"}>
      <Icon name="crown" className="h-3 w-3" />
      {showLabel && vipLabel(tier)}
    </span>
  );
}

export function LevelBadge({ level }: { level: number }) {
  return (
    <span className="badge-level" title={`Level ${level}`}>
      LV {level}
    </span>
  );
}

export function LiveBadge({ label = "Live" }: { label?: string }) {
  return (
    <span className="badge-live">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
      {label}
    </span>
  );
}

export function VerifiedBadge({ label = "Verified" }: { label?: string }) {
  return (
    <span className="badge-verified">
      <Icon name="check" className="h-3 w-3" />
      {label}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  const label = role === "cohost" ? "Co-host" : role.charAt(0).toUpperCase() + role.slice(1);
  return <span className="badge-role">{label}</span>;
}

const rarityStyles: Record<string, string> = {
  common: "border-slate-400/25 bg-slate-400/10 text-slate-300",
  rare: "border-sky-400/30 bg-sky-500/10 text-sky-300",
  epic: "border-violet-400/30 bg-violet-500/15 text-violet-200",
  legendary: "border-amber-400/35 bg-amber-400/15 text-amber-300",
};

export function RarityBadge({ rarity }: { rarity: string }) {
  return (
    <span className={`badge ${rarityStyles[rarity] ?? rarityStyles.common}`}>{rarity}</span>
  );
}

export function rarityText(rarity: string) {
  return rarityStyles[rarity] ?? rarityStyles.common;
}
