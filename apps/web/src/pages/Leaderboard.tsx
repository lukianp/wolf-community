import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import Icon, { type IconName } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import Spinner from "../components/Spinner";
import { VipBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { formatCredits, formatNumber } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import type { LeaderboardRow } from "../lib/types";

type Metric = "reputation" | "gifts" | "followers" | "messages";

const METRICS: { id: Metric; label: string; icon: IconName; unit: string; blurb: string }[] = [
  { id: "reputation", label: "Reputation", icon: "star", unit: "rep", blurb: "The all-round score. Missions, gifts and stage time all feed it." },
  { id: "gifts", label: "Gifting", icon: "gift", unit: "credits", blurb: "Who has sent the most credits as gifts. Generosity is a flex." },
  { id: "followers", label: "Followers", icon: "users", unit: "followers", blurb: "The hosts people come back for. Follows are the slow burn." },
  { id: "messages", label: "Chat", icon: "message", unit: "messages", blurb: "The people who keep the room alive between songs." },
];

const MEDALS = ["🥇", "🥈", "🥉"];

export default function Leaderboard() {
  const { user } = useAuth();
  const { show } = useToast();
  const [metric, setMetric] = useState<Metric>("reputation");
  const [period, setPeriod] = useState<"week" | "all">("all");
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);

  const meta = METRICS.find((m) => m.id === metric) ?? METRICS[0];

  useEffect(() => {
    let alive = true;
    setLoading(true);
    request<LeaderboardRow[]>("leaderboard top", {
      metric,
      period: metric === "gifts" ? period : undefined,
    })
      .then((list) => {
        if (alive) setRows(list);
      })
      .catch((e) => show(e.message ?? "Could not load the board", "error"))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metric, period]);

  const top = rows.slice(0, 3);
  const rest = rows.slice(3);
  const mine = user ? rows.find((r) => r.userId === user.id) : null;

  const valueLabel = (row: LeaderboardRow) => {
    if (metric === "gifts") return formatCredits(row.value);
    return formatNumber(row.value);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="The pack, ranked"
        title="Leaderboard"
        subtitle="Reputation is earned in public. Every room you join, every gift you send and every night you host moves you up."
        actions={
          <>
            <Link to="/missions" className="btn-ghost btn-sm">
              <Icon name="sparkles" className="h-3.5 w-3.5" />
              Earn reputation
            </Link>
            <Link to="/stars" className="btn-primary btn-sm">
              <Icon name="gift" className="h-3.5 w-3.5" />
              Send a gift
            </Link>
          </>
        }
      />

      <section className="relative overflow-hidden rounded-3xl border border-amber-300/20 bg-[#0c0913] p-5 sm:p-7">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(700px_340px_at_50%_-20%,rgba(245,179,1,.22),transparent_60%),radial-gradient(600px_320px_at_0%_100%,rgba(124,58,237,.22),transparent_60%)]" />
        <div className="cover-grid pointer-events-none absolute inset-0 opacity-[0.08]" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="badge-vip">
              <Icon name="trophy" className="h-3 w-3" />
              Season 1
            </span>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-white">
              The top of the pack
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-400">{meta.blurb}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/25 px-5 py-4 text-center">
            <p className="font-display text-3xl font-bold text-white">{formatNumber(rows.length)}</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">ranked members</p>
          </div>
        </div>

        <div className="relative mt-6 flex flex-wrap items-center gap-1.5">
          {METRICS.map((m) => (
            <button
              key={m.id}
              onClick={() => setMetric(m.id)}
              className={`chip ${metric === m.id ? "chip-active" : ""}`}
            >
              <Icon name={m.icon} className="h-3.5 w-3.5" />
              {m.label}
            </button>
          ))}
          {metric === "gifts" && (
            <div className="ml-auto flex rounded-full border border-white/10 bg-white/[0.03] p-0.5">
              {(["week", "all"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`rounded-full px-3 py-1 text-[10px] font-bold transition ${
                    period === p ? "bg-white/10 text-white" : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {p === "week" ? "This week" : "All time"}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {loading ? (
        <Spinner label="Counting the votes…" />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="trophy"
          title="The board is still warming up"
          description="No one has scored in this metric yet. Be the first name on it."
          action={
            <Link to="/discover" className="btn-primary btn-sm">
              Find a room
            </Link>
          }
        />
      ) : (
        <>
          <section className="grid items-end gap-3 sm:grid-cols-3">
            {[top[1], top[0], top[2]].map((row, slot) => {
              if (!row) return <div key={`empty-${slot}`} className="hidden sm:block" />;
              const place = row.rank;
              const first = place === 1;
              return (
                <Link
                  key={row.userId}
                  to={`/u/${row.userId}`}
                  className={`group relative overflow-hidden rounded-3xl border p-5 text-center transition ${
                    first
                      ? "border-amber-300/35 bg-gradient-to-b from-amber-400/15 via-[#141021] to-[#0c0913] shadow-gold sm:order-2 sm:pb-8"
                      : "border-white/[0.08] bg-gradient-to-b from-white/[0.05] to-[#0b0814] sm:order-1 sm:mt-6"
                  } ${place === 3 ? "sm:order-3" : ""}`}
                >
                  <div className="pointer-events-none absolute -top-10 left-1/2 h-28 w-28 -translate-x-1/2 rounded-full bg-amber-300/10 blur-2xl" />
                  <span className="relative text-2xl">{MEDALS[place - 1]}</span>
                  <div className="relative mt-2 flex justify-center">
                    <Avatar
                      name={row.nickname}
                      frame={row.equippedFrame}
                      size={first ? "2xl" : "xl"}
                      className="transition group-hover:scale-[1.03]"
                    />
                  </div>
                  <p className="relative mt-3 flex items-center justify-center gap-1.5 font-display text-lg font-semibold text-white">
                    {row.nickname}
                    <VipBadge tier={row.vipTier} showLabel={false} />
                  </p>
                  <p className="relative mt-0.5 text-[11px] font-medium text-slate-500">
                    LV {row.level} · {formatNumber(row.reputationPoints)} rep
                  </p>
                  <p className={`relative mt-3 font-display text-2xl font-bold ${first ? "text-amber-200" : "text-white"}`}>
                    {valueLabel(row)}
                    <span className="ml-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{meta.unit}</span>
                  </p>
                  {row.equippedCharm && (
                    <span className="relative mt-2 inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/25 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                      ✨ {row.equippedCharm}
                    </span>
                  )}
                </Link>
              );
            })}
          </section>

          {mine && (
            <div className="flex items-center gap-3 rounded-2xl border border-violet-400/30 bg-violet-500/10 px-4 py-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-500/20 text-xs font-bold text-violet-200">
                {mine.rank}
              </span>
              <Avatar name={mine.nickname} frame={mine.equippedFrame} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">You are #{mine.rank}</p>
                <p className="text-[11px] text-violet-200/70">
                  {valueLabel(mine)} {meta.unit} · {mine.rank <= 10 ? "inside the top ten" : "keep climbing"}
                </p>
              </div>
              <Link to="/missions" className="btn-ghost btn-sm">
                Move up
              </Link>
            </div>
          )}

          <section className="panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
              <h3 className="font-display text-sm font-semibold text-white">The rest of the pack</h3>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                {metric === "gifts" ? (period === "week" ? "This week" : "All time") : "All time"}
              </span>
            </div>
            <div className="divide-y divide-white/[0.04]">
              {rest.map((row) => {
                const isMe = user?.id === row.userId;
                return (
                  <Link
                    key={row.userId}
                    to={`/u/${row.userId}`}
                    className={`flex items-center gap-3 px-4 py-2.5 transition hover:bg-white/[0.03] ${isMe ? "bg-violet-500/[0.07]" : ""}`}
                  >
                    <span className={`w-7 text-center text-xs font-bold ${row.rank <= 10 ? "text-slate-300" : "text-slate-600"}`}>
                      {row.rank}
                    </span>
                    <Avatar name={row.nickname} frame={row.equippedFrame} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-white">
                        {row.nickname}
                        <VipBadge tier={row.vipTier} showLabel={false} />
                        {isMe && <span className="badge-level">You</span>}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        LV {row.level} · {formatNumber(row.reputationPoints)} rep
                        {metric === "gifts" && row.count ? ` · ${row.count} gifts` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-sm font-bold text-white">{valueLabel(row)}</p>
                      <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-600">{meta.unit}</p>
                    </div>
                    <Icon name="chevronRight" className="h-4 w-4 text-slate-600" />
                  </Link>
                );
              })}
            </div>
            {rest.length === 0 && (
              <p className="px-4 py-6 text-center text-xs text-slate-500">Only the podium so far. The season is young.</p>
            )}
          </section>
        </>
      )}

      <section className="grid gap-4 lg:grid-cols-3">
        {METRICS.map((m) => (
          <button
            key={m.id}
            onClick={() => setMetric(m.id)}
            className={`panel panel-hover p-4 text-left ${metric === m.id ? "border-violet-400/30" : ""}`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-violet-300">
              <Icon name={m.icon} className="h-4 w-4" />
            </span>
            <h3 className="mt-2.5 font-display text-sm font-semibold text-white">{m.label}</h3>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{m.blurb}</p>
          </button>
        ))}
      </section>
    </div>
  );
}
