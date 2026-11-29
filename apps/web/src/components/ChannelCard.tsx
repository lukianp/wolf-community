import { Link } from "react-router-dom";
import Avatar from "./Avatar";
import CoverArt from "./CoverArt";
import Icon from "./Icon";
import { VerifiedBadge } from "./Badge";
import { categoryMeta, formatNumber, timeAgo } from "../lib/format";
import type { Channel } from "../lib/types";

function LanguageChip({ lang }: { lang: string }) {
  return (
    <span className="rounded-full border border-white/10 bg-black/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300 backdrop-blur">
      {lang === "ar" ? "العربية" : "EN"}
    </span>
  );
}

export default function ChannelCard({
  channel,
  variant = "grid",
}: {
  channel: Channel;
  variant?: "grid" | "featured" | "compact";
}) {
  if (variant === "compact") {
    return (
      <Link
        to={`/g/${channel.id}`}
        className="group flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/[0.05]"
      >
        <CoverArt coverKey={channel.cover} className="h-11 w-11 shrink-0 rounded-xl" grid={false}>
          <span className="absolute inset-0 flex items-center justify-center text-lg">
            {categoryMeta(channel.category).icon}
          </span>
        </CoverArt>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-white group-hover:text-violet-200">{channel.name}</span>
            {channel.isVipOnly && <Icon name="crown" className="h-3 w-3 shrink-0 text-amber-300" />}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className={`inline-block h-1.5 w-1.5 rounded-full ${channel.online > 0 ? "bg-emerald-400" : "bg-slate-600"}`} />
            {channel.online > 0 ? `${channel.online} online` : `${formatNumber(channel.memberCount)} members`}
          </span>
        </span>
      </Link>
    );
  }

  const featured = variant === "featured";

  return (
    <Link
      to={`/g/${channel.id}`}
      className={`group panel panel-hover relative flex flex-col overflow-hidden ${featured ? "sm:flex-row" : ""}`}
    >
      <CoverArt
        coverKey={channel.cover}
        className={`relative shrink-0 ${featured ? "h-40 sm:h-auto sm:w-2/5" : "h-32"}`}
      >
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {channel.isVipOnly && (
              <span className="badge-vip backdrop-blur">
                <Icon name="crown" className="h-3 w-3" />
                VIP
              </span>
            )}
            {channel.verificationTier === "verified" && <VerifiedBadge label="Verified" />}
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/35 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
            <span className={`h-1.5 w-1.5 rounded-full ${channel.online > 0 ? "animate-pulse bg-emerald-400" : "bg-slate-400"}`} />
            {channel.online > 0 ? `${channel.online} online` : "quiet"}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/55 to-transparent p-3 pt-8">
          <div className="min-w-0">
            <h3 className={`truncate font-display font-semibold text-white ${featured ? "text-xl" : "text-base"}`}>
              {channel.name}
            </h3>
            <p className="truncate text-[11px] font-medium text-white/70">
              {categoryMeta(channel.category).icon} {categoryMeta(channel.category).label}
              {channel.owner ? ` · ${channel.owner.nickname}` : ""}
            </p>
          </div>
          <LanguageChip lang={channel.language} />
        </div>
      </CoverArt>

      <div className={`flex min-w-0 flex-1 flex-col p-4 ${featured ? "sm:p-5" : ""}`}>
        <p className="line-clamp-2 text-sm leading-relaxed text-slate-400">{channel.description || "A new room finding its people."}</p>

        {channel.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {channel.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="rounded-full bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-slate-400">
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <div className="flex min-w-0 items-center gap-2">
            {channel.owner && (
              <Avatar name={channel.owner.nickname} src={channel.owner.avatarUrl} frame={channel.owner.equippedFrame} size="xs" />
            )}
            <span className="truncate text-[11px] text-slate-500">
              {channel.lastMessage
                ? `${channel.lastMessage.nickname}: ${channel.lastMessage.body}`
                : `${formatNumber(channel.memberCount)} members`}
            </span>
          </div>
          <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-violet-300 opacity-0 transition group-hover:opacity-100">
            Enter <Icon name="arrowRight" className="h-3 w-3" />
          </span>
        </div>
        {channel.lastMessage && (
          <p className="mt-1 text-right text-[10px] text-slate-600">{timeAgo(channel.lastMessage.createdAt)}</p>
        )}
      </div>
    </Link>
  );
}
