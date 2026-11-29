import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Avatar from "./Avatar";
import { LevelBadge, VipBadge } from "./Badge";
import type { User } from "../lib/types";

export default function UserRow({
  user,
  subtitle,
  right,
  online,
  className = "",
}: {
  user: User;
  subtitle?: string;
  right?: ReactNode;
  online?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/[0.04] ${className}`}>
      <Link to={`/u/${user.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={user.nickname} src={user.avatarUrl} frame={user.equippedFrame} online={online} size="md" />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-white">{user.nickname}</span>
            <VipBadge tier={user.vipTier} showLabel={false} />
          </span>
          <span className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
            {subtitle ? <span className="truncate">{subtitle}</span> : <span>LV {user.level}</span>}
            {!subtitle && <span>·</span>}
            {!subtitle && <span>{user.reputationPoints.toLocaleString()} rep</span>}
          </span>
        </span>
      </Link>
      {right ?? <LevelBadge level={user.level} />}
    </div>
  );
}
