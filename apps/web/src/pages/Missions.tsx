import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import Icon, { type IconName } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import Spinner from "../components/Spinner";
import { VipBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { formatNumber, timeAgo } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import type { LeaderboardRow, Mission, MissionSummary, User } from "../lib/types";

type Category = { id: string; label: string; icon: string };

const ICON_MAP: Record<string, IconName> = {
  message: "message",
  mic: "mic",
  gift: "gift",
  users: "users",
  crown: "crown",
  sparkles: "sparkles",
  flame: "flame",
  trophy: "trophy",
  coin: "coin",
  heart: "heart",
};

export default function Missions() {
  const { user, token, setAuth } = useAuth();
  const { show } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [summary, setSummary] = useState<MissionSummary | null>(null);
  const [leaders, setLeaders] = useState<LeaderboardRow[]>([]);
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState("");
  const [lastClaim, setLastClaim] = useState<{ title: string; reward: number } | null>(null);

  function load() {
    setLoading(true);
    Promise.all([
      request<Category[]>("mission categories"),
      request<Mission[]>("mission list"),
      request<MissionSummary>("mission summary"),
      request<LeaderboardRow[]>("leaderboard top", { metric: "reputation" }),
    ])
      .then(([cats, list, sum, top]) => {
        setCategories(cats);
        setMissions(list);
        setSummary(sum);
        setLeaders(top.slice(0, 5));
      })
      .catch((e) => show(e.message ?? "Could not load missions", "error"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function claim(mission: Mission) {
    if (!user) {
      show("Sign in to claim rewards", "info");
      return;
    }
    setClaiming(mission.id);
    try {
      const res = await request<{ reward: number; user: User }>("mission claim", { missionId: mission.id });
      if (token) setAuth(token, res.user);
      setMissions((prev) => prev.map((m) => (m.id === mission.id ? { ...m, claimed: true } : m)));
      setSummary((s) =>
        s ? { ...s, claimed: s.claimed + 1, claimedReward: s.claimedReward + res.reward } : s,
      );
      setLastClaim({ title: mission.title, reward: res.reward });
      show(`+${res.reward} reputation. Nice work.`, "success");
    } catch (e: any) {
      show(e.message ?? "Could not claim", "error");
    } finally {
      setClaiming("");
    }
  }

  const filtered = useMemo(
    () => (category === "all" ? missions : missions.filter((m) => m.categoryId === category)),
    [missions, category],
  );

  const completedCount = missions.filter((m) => m.completed).length;
  const claimable = missions.filter((m) => m.completed && !m.claimed);
  const progressPct = missions.length ? Math.round((summary?.claimed ?? 0) / missions.length * 100) : 0;
  const rewardTotal = summary?.totalReward ?? 0;
  const earned = summary?.claimedReward ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Daily & challenges"
        title="Missions"
        subtitle="Show up, speak up, send something nice. Every action pushes your reputation and unlocks credits for the store."
        actions={
          <button onClick={load} className="btn-ghost btn-sm">
            <Icon name="refresh" className="h-3.5 w-3.5" />
            Refresh
          </button>
        }
      />

      <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0b0814] p-5 sm:p-6">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_320px_at_0%_0%,rgba(124,58,237,.3),transparent_60%),radial-gradient(500px_300px_at_100%_100%,rgba(192,38,211,.18),transparent_60%)]" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="eyebrow">Your streak</p>
              <div className="mt-1 flex items-end gap-2">
                <p className="font-display text-5xl font-bold leading-none text-white">{summary?.streak ?? 0}</p>
                <p className="pb-1 text-sm font-semibold text-slate-400">days in a row</p>
              </div>
              <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-400">
                {summary?.streak
                  ? "Claim at least one mission a day to keep the streak alive. It is the cheapest reputation in the app."
                  : "Claim your first mission today and the streak starts counting."}
              </p>
            </div>
            <div className="relative flex h-24 w-24 items-center justify-center">
              <svg viewBox="0 0 100 100" className="h-24 w-24 -rotate-90">
                <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="9" />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="url(#missionRing)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={`${(progressPct / 100) * 264} 264`}
                />
                <defs>
                  <linearGradient id="missionRing" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" />
                    <stop offset="100%" stopColor="#f0abfc" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute text-center">
                <p className="font-display text-lg font-bold text-white">{progressPct}%</p>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">claimed</p>
              </div>
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-3 gap-3 border-t border-white/[0.07] pt-4">
            {[
              { label: "Missions done", value: `${summary?.claimed ?? 0}/${summary?.total ?? missions.length}` },
              { label: "Ready to claim", value: String(claimable.length) },
              { label: "Reputation earned", value: formatNumber(earned) },
            ].map((s) => (
              <div key={s.label}>
                <p className="font-display text-lg font-semibold text-white">{s.value}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-amber-300/20 bg-gradient-to-br from-amber-400/15 via-fuchsia-500/10 to-violet-600/15 p-5 sm:p-6">
          <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-amber-300/20 blur-3xl" />
          <div className="relative flex items-center gap-2 text-amber-200">
            <Icon name="crown" className="h-4 w-4" />
            <span className="text-[10px] font-bold uppercase tracking-[0.18em]">VIP missions</span>
          </div>
          <h3 className="relative mt-2 font-display text-xl font-semibold text-white">
            {user && (user.vipTier === "vip" || user.vipTier === "premium")
              ? "Your bonus track is open"
              : "Bigger rewards, same effort"}
          </h3>
          <p className="relative mt-1.5 text-xs leading-relaxed text-slate-300/80">
            VIP members unlock exclusive missions worth up to 2,000 reputation. If you are already speaking every
            night, the gold track pays for itself.
          </p>
          <div className="relative mt-4 space-y-2">
            {missions
              .filter((m) => m.categoryId === "vip")
              .slice(0, 2)
              .map((m) => (
                <div key={m.id} className="flex items-center gap-2 rounded-xl border border-amber-300/20 bg-black/20 px-3 py-2">
                  <span className="text-base">{m.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-amber-50">{m.title}</span>
                  <span className="text-[10px] font-bold text-amber-200">+{m.reward}</span>
                </div>
              ))}
            {missions.every((m) => m.categoryId !== "vip") && (
              <p className="rounded-xl border border-amber-300/20 bg-black/20 px-3 py-2 text-[11px] text-amber-100/80">
                VIP missions appear here once your account is upgraded.
              </p>
            )}
          </div>
          <Link to="/vip" className="btn-vip btn-sm relative mt-4">
            <Icon name="crown" className="h-3.5 w-3.5" />
            {user && user.vipTier !== "free" ? "See your perks" : "Unlock VIP missions"}
          </Link>
        </div>
      </section>

      {lastClaim && (
        <div className="pop-in flex items-center gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
            <Icon name="check" className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-emerald-50">Claimed: {lastClaim.title}</p>
            <p className="text-[11px] text-emerald-200/70">+{lastClaim.reward} reputation added to your profile.</p>
          </div>
          <button onClick={() => setLastClaim(null)} className="icon-btn-sm">
            <Icon name="x" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`chip ${category === c.id ? "chip-active" : ""}`}
              >
                <span>{c.icon}</span>
                {c.label}
              </button>
            ))}
            <span className="ml-auto text-[11px] font-medium text-slate-500">{filtered.length} missions</span>
          </div>

          {loading ? (
            <Spinner label="Loading your missions…" />
          ) : filtered.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon="sparkles"
                title="No missions in this track yet"
                description="Try another category — the daily track always has something."
              />
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {filtered.map((m) => {
                const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                const vipLocked = m.categoryId === "vip" && (!user || user.vipTier === "free");
                return (
                  <div
                    key={m.id}
                    className={`panel relative overflow-hidden p-4 transition ${
                      m.claimed ? "opacity-70" : m.completed ? "border-emerald-400/25" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-xl ${
                          m.claimed
                            ? "border-emerald-400/25 bg-emerald-500/10"
                            : m.completed
                              ? "border-emerald-400/30 bg-emerald-500/15"
                              : "border-white/10 bg-white/[0.04]"
                        }`}
                      >
                        {m.icon || <Icon name={ICON_MAP[m.metric] ?? "sparkles"} className="h-4 w-4" />}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-semibold text-white">{m.title}</h3>
                          {m.categoryId === "vip" && <VipBadge tier="vip" />}
                          {m.claimed && <span className="badge-verified">Claimed</span>}
                          {!m.claimed && m.completed && <span className="badge-vip">Ready</span>}
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{m.description}</p>

                        <div className="mt-3 flex items-center gap-3">
                          <div className="progress flex-1">
                            <span style={{ width: `${pct}%` }} />
                          </div>
                          <span className="shrink-0 text-[10px] font-bold text-slate-500">
                            {Math.min(m.progress, m.target)}/{m.target}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <span className="flex items-center gap-1 text-sm font-bold text-amber-200">
                          <Icon name="star" className="h-3.5 w-3.5" />
                          +{m.reward}
                        </span>
                        {m.claimed ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                            <Icon name="check" className="h-3.5 w-3.5" />
                            Done
                          </span>
                        ) : vipLocked ? (
                          <Link to="/vip" className="btn-vip btn-sm">
                            VIP
                          </Link>
                        ) : (
                          <button
                            onClick={() => claim(m)}
                            disabled={!m.completed || claiming === m.id || !user}
                            className={m.completed ? "btn-primary btn-sm" : "btn-ghost btn-sm"}
                          >
                            {claiming === m.id ? "Claiming…" : m.completed ? "Claim" : "In progress"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <aside className="space-y-4 self-start xl:sticky xl:top-24">
          <div className="panel p-4">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="trophy" className="h-4 w-4 text-amber-300" />
              Reputation leaders
            </h3>
            <div className="mt-3 space-y-1">
              {leaders.map((row) => (
                <Link key={row.userId} to={`/u/${row.userId}`} className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 hover:bg-white/[0.04]">
                  <span className={`w-4 text-center text-xs font-bold ${row.rank === 1 ? "text-amber-300" : "text-slate-500"}`}>{row.rank}</span>
                  <Avatar name={row.nickname} frame={row.equippedFrame} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">{row.nickname}</span>
                  <span className="text-[10px] font-bold text-slate-400">{formatNumber(row.value)}</span>
                </Link>
              ))}
              {leaders.length === 0 && <p className="py-3 text-center text-[11px] text-slate-500">No rankings yet.</p>}
            </div>
          </div>

          <div className="panel p-4">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="coin" className="h-4 w-4 text-emerald-300" />
              Reward pool
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {formatNumber(rewardTotal)} reputation is available across every mission this season. You have claimed{" "}
              {formatNumber(earned)}.
            </p>
            <div className="progress progress-gold mt-3">
              <span style={{ width: `${rewardTotal ? Math.min(100, (earned / rewardTotal) * 100) : 0}%` }} />
            </div>
            <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
              {formatNumber(Math.max(0, rewardTotal - earned))} left on the board
            </p>
          </div>

          <div className="panel p-4">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="clock" className="h-4 w-4 text-sky-300" />
              How it works
            </h3>
            <ol className="mt-2 space-y-2 text-[11px] leading-relaxed text-slate-400">
              <li className="flex gap-2">
                <span className="font-bold text-violet-300">1.</span> Do the thing — send a message, join a room, send a gift.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-violet-300">2.</span> Progress updates the moment you act, no refresh needed.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-violet-300">3.</span> Claim reputation, level up and unlock store cosmetics.
              </li>
            </ol>
            <p className="mt-3 border-t border-white/[0.06] pt-2 text-[10px] text-slate-600">
              Missions are per account and cannot be claimed twice. Last checked {timeAgo(new Date().toISOString())}.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
