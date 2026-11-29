import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import ChannelCard from "../components/ChannelCard";
import CoverArt from "../components/CoverArt";
import EmptyState from "../components/EmptyState";
import Icon from "../components/Icon";
import { LiveBadge, VipBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { CATEGORIES, categoryMeta, countdown, formatNumber, timeAgo } from "../lib/format";
import { request } from "../socket";
import { useAuth, usePresence } from "../store";
import type { Channel, EventItem, LeaderboardRow } from "../lib/types";

type GiftLeader = {
  userId: string;
  nickname: string;
  vipTier: string;
  level: number;
  credits: number;
  count: number;
};

export default function Discover() {
  const token = useAuth((s) => s.token);
  const presenceCount = usePresence((s) => s.count);
  const { show } = useToast();

  const [channels, setChannels] = useState<Channel[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [leaders, setLeaders] = useState<LeaderboardRow[]>([]);
  const [giftLeaders, setGiftLeaders] = useState<GiftLeader[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [category, setCategory] = useState("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"popular" | "newest">("popular");

  function load() {
    setLoading(true);
    setFailed(false);
    Promise.all([
      request<Channel[]>("channel list"),
      request<EventItem[]>("event list"),
      request<LeaderboardRow[]>("leaderboard top", { metric: "reputation" }),
      request<{ topGifters: GiftLeader[]; totalCredits: number }>("gift leaderboard", { period: "week" }),
    ])
      .then(([c, e, l, g]) => {
        setChannels(c);
        setEvents(e);
        setLeaders(l.slice(0, 6));
        setGiftLeaders(g.topGifters ?? []);
      })
      .catch((e) => {
        setFailed(true);
        show(e.message ?? "Could not load the community", "error");
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const filtered = useMemo(() => {
    let list = [...channels];
    if (category !== "all") list = list.filter((c) => c.category === category);
    const term = q.trim().toLowerCase();
    if (term) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(term) ||
          c.description.toLowerCase().includes(term) ||
          c.tags.some((tag) => tag.toLowerCase().includes(term)),
      );
    }
    list.sort((a, b) =>
      sort === "newest"
        ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        : b.online * 4 + b.memberCount - (a.online * 4 + a.memberCount),
    );
    return list;
  }, [channels, category, q, sort]);

  const liveEvents = events.filter((e) => e.isLive);
  const upcoming = events.filter((e) => !e.isLive).slice(0, 3);
  const featuredEvent = liveEvents[0] ?? events[0];
  const vipRooms = channels.filter((c) => c.isVipOnly);
  const totalMembers = channels.reduce((sum, c) => sum + c.memberCount, 0);

  const trendingTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of channels) for (const tag of c.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [channels]);

  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0b0814]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_420px_at_15%_-10%,rgba(124,58,237,.35),transparent_60%),radial-gradient(700px_420px_at_90%_10%,rgba(192,38,211,.22),transparent_60%),radial-gradient(700px_420px_at_50%_120%,rgba(245,179,1,.12),transparent_60%)]" />
        <div className="cover-grid pointer-events-none absolute inset-0 opacity-[0.12]" />
        <div className="relative grid gap-8 p-6 sm:p-9 lg:grid-cols-[1.12fr_1fr] lg:items-center lg:p-10">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-violet-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              {presenceCount > 0 ? `${presenceCount} in the pack right now` : "The pack is waking up"}
            </span>
            <h1 className="mt-4 font-display text-[34px] font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl">
              Find your people.
              <br />
              <span className="text-gradient">Take the mic.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-400 sm:text-base">
              Voice rooms for music, late-night talks, gaming and everything in between. Join a stage, send a gift,
              or build a room that feels like yours.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <a href="#rooms" className="btn-primary">
                <Icon name="compass" className="h-4 w-4" />
                Explore rooms
              </a>
              <Link to="/create" className="btn-ghost">
                <Icon name="plus" className="h-4 w-4" />
                Start a room
              </Link>
            </div>
            <div className="mt-8 grid max-w-lg grid-cols-3 gap-4">
              {[
                { value: formatNumber(liveEvents.length || channels.filter((c) => c.online > 0).length), label: "rooms live" },
                { value: formatNumber(totalMembers), label: "pack members" },
                { value: formatNumber(giftLeaders.reduce((s, g) => s + g.credits, 0)), label: "credits gifted / wk" },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="font-display text-xl font-semibold text-white sm:text-2xl">{stat.value}</p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          {featuredEvent && (
            <div className="relative hidden lg:block">
              <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-violet-500/20 via-fuchsia-500/10 to-amber-400/10 blur-2xl" />
              <Link
                to={featuredEvent.channelId ? `/g/${featuredEvent.channelId}` : "/events"}
                className="group relative block overflow-hidden rounded-2xl border border-white/10 bg-black/35 p-3 shadow-2xl backdrop-blur"
              >
                <CoverArt coverKey={featuredEvent.cover} className="h-44 rounded-xl">
                  <div className="absolute left-3 top-3 flex gap-1.5">
                    {featuredEvent.isLive ? <LiveBadge /> : <span className="badge-verified">Up next</span>}
                    <span className="rounded-full border border-white/20 bg-black/35 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
                      {categoryMeta(featuredEvent.category).icon} {categoryMeta(featuredEvent.category).label}
                    </span>
                  </div>
                  <div className="absolute inset-x-3 bottom-3">
                    <p className="font-display text-lg font-semibold leading-tight text-white">{featuredEvent.title}</p>
                    <p className="mt-0.5 text-[11px] text-white/70">
                      {featuredEvent.channelName ?? "Main stage"} · {formatNumber(featuredEvent.attendees)} attending
                    </p>
                  </div>
                </CoverArt>
                <div className="flex items-center gap-2 px-1 pb-0.5 pt-3">
                  <Avatar name={featuredEvent.host.nickname} src={featuredEvent.host.avatarUrl} frame={featuredEvent.host.equippedFrame} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">{featuredEvent.host.nickname}</p>
                    <p className="text-[10px] text-slate-500">{countdown(featuredEvent.startsAt).text}</p>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-white/[0.07] px-2.5 py-1 text-[10px] font-bold text-white transition group-hover:bg-violet-500/25">
                    Enter
                    <Icon name="arrowRight" className="h-3 w-3" />
                  </span>
                </div>
              </Link>
              <div className="absolute -bottom-4 -left-4 flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0d0a17]/95 px-3 py-2 shadow-xl backdrop-blur">
                <div className="flex -space-x-2">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0d0a17] bg-gradient-to-br ${
                        ["from-violet-500 to-fuchsia-600", "from-sky-500 to-indigo-600", "from-amber-400 to-orange-500"][i]
                      } text-[9px] font-bold text-white`}
                    >
                      {["L", "O", "S"][i]}
                    </span>
                  ))}
                </div>
                <div className="flex h-4 items-end gap-0.5 text-violet-300">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className="eq-bar w-0.5 animate-pulse rounded-full bg-current" style={{ height: `${[8, 14, 6, 11][i]}px` }} />
                  ))}
                </div>
                <span className="text-[10px] font-semibold text-slate-300">on stage now</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {liveEvents.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LiveBadge label="Live now" />
              <h2 className="section-title">Happening in the pack</h2>
            </div>
            <Link to="/events" className="text-xs font-semibold text-violet-300 hover:text-violet-200">
              All events
            </Link>
          </div>
          <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {liveEvents.slice(0, 4).map((e) => (
              <Link
                key={e.id}
                to={e.channelId ? `/g/${e.channelId}` : "/events"}
                className="group panel panel-hover flex min-w-[290px] max-w-[340px] items-center gap-3 p-3"
              >
                <CoverArt coverKey={e.cover} className="h-16 w-16 shrink-0 rounded-xl" grid={false}>
                  <span className="absolute inset-0 flex items-center justify-center text-2xl">{categoryMeta(e.category).icon}</span>
                </CoverArt>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white group-hover:text-violet-200">{e.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {e.host.nickname} · {formatNumber(e.attendees)} here
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-rose-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
                    LIVE
                  </span>
                </div>
                <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-slate-600 transition group-hover:text-violet-300" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <div id="rooms" className="scroll-mt-24">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Explore</p>
                <h2 className="section-title">Rooms with a pulse</h2>
              </div>
              <span className="text-xs font-medium text-slate-500">{filtered.length} rooms</span>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={`chip ${category === c.id ? "chip-active" : ""}`}
                >
                  <span>{c.icon}</span>
                  {c.label}
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search rooms, tags or moods…"
                  className="input pl-10"
                />
              </div>
              <select value={sort} onChange={(e) => setSort(e.target.value as "popular" | "newest")} className="select sm:w-40">
                <option value="popular">Most active</option>
                <option value="newest">Newest first</option>
              </select>
            </div>
          </div>

          {vipRooms.length > 0 && category === "all" && !q.trim() && (
            <section className="mt-5">
              <div className="mb-2.5 flex items-center gap-2">
                <Icon name="crown" className="h-4 w-4 text-amber-300" />
                <h3 className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-amber-200">The gold rooms</h3>
                <span className="badge-vip">VIP access</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {vipRooms.slice(0, 2).map((c) => (
                  <ChannelCard key={c.id} channel={c} />
                ))}
              </div>
            </section>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {loading &&
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="panel overflow-hidden">
                  <div className="skeleton h-32 rounded-none" />
                  <div className="space-y-2 p-4">
                    <div className="skeleton h-4 w-3/4" />
                    <div className="skeleton h-3 w-full" />
                    <div className="skeleton h-3 w-2/3" />
                  </div>
                </div>
              ))}
            {!loading && filtered.map((c) => <ChannelCard key={c.id} channel={c} />)}
          </div>

          {!loading && !failed && filtered.length === 0 && (
            <div className="mt-5">
              <EmptyState
                icon="search"
                title="No rooms match that yet"
                description="Try a different category, clear the search, or start the room you were looking for."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      onClick={() => {
                        setCategory("all");
                        setQ("");
                      }}
                      className="btn-ghost"
                    >
                      Clear filters
                    </button>
                    <Link to="/create" className="btn-primary">
                      Create a room
                    </Link>
                  </div>
                }
              />
            </div>
          )}

          {failed && !loading && (
            <div className="mt-5">
              <EmptyState
                icon="wifi"
                title="The pack is out of reach"
                description="The API did not answer. Make sure it is running on port 4000."
                action={
                  <button onClick={load} className="btn-primary">
                    Try again
                  </button>
                }
              />
            </div>
          )}

          <section className="relative mt-7 overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-violet-600/25 via-fuchsia-600/15 to-amber-400/10 p-6 sm:p-8">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-fuchsia-500/20 blur-3xl" />
            <div className="relative flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="eyebrow">Your turn</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-white sm:text-2xl">Build the room you keep looking for.</h3>
                <p className="mt-1 max-w-lg text-sm text-slate-300/80">
                  Pick a cover, set the rules, open the stage. VIP hosts get verified rooms and gold accents.
                </p>
              </div>
              <Link to="/create" className="btn-primary shrink-0">
                <Icon name="plus" className="h-4 w-4" />
                Create a room
              </Link>
            </div>
          </section>
        </div>

        <aside className="space-y-4 self-start xl:sticky xl:top-24">
          <div className="panel p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <Icon name="trophy" className="h-4 w-4 text-amber-300" />
                Top of the pack
              </h3>
              <Link to="/leaderboard" className="text-[11px] font-semibold text-violet-300 hover:text-violet-200">
                All
              </Link>
            </div>
            <div className="mt-3 space-y-1">
              {leaders.slice(0, 5).map((row) => (
                <Link
                  key={row.userId}
                  to={`/u/${row.userId}`}
                  className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 transition hover:bg-white/[0.04]"
                >
                  <span
                    className={`w-5 text-center font-display text-sm font-bold ${
                      row.rank === 1 ? "text-amber-300" : row.rank === 2 ? "text-slate-300" : row.rank === 3 ? "text-orange-400" : "text-slate-600"
                    }`}
                  >
                    {row.rank}
                  </span>
                  <Avatar name={row.nickname} frame={row.equippedFrame} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-xs font-semibold text-white">
                      {row.nickname}
                      <VipBadge tier={row.vipTier} showLabel={false} />
                    </p>
                    <p className="text-[10px] text-slate-500">LV {row.level}</p>
                  </div>
                  <span className="text-[11px] font-bold text-slate-400">{formatNumber(row.value)}</span>
                </Link>
              ))}
              {leaders.length === 0 && <p className="py-4 text-center text-xs text-slate-500">No rankings yet.</p>}
            </div>
          </div>

          {upcoming.length > 0 && (
            <div className="panel p-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                  <Icon name="calendar" className="h-4 w-4 text-sky-300" />
                  Coming up
                </h3>
                <Link to="/events" className="text-[11px] font-semibold text-violet-300 hover:text-violet-200">
                  All
                </Link>
              </div>
              <div className="mt-3 space-y-2">
                {upcoming.map((e) => {
                  const date = new Date(e.startsAt);
                  return (
                    <Link
                      key={e.id}
                      to={e.channelId ? `/g/${e.channelId}` : "/events"}
                      className="flex items-center gap-3 rounded-xl px-1.5 py-1.5 transition hover:bg-white/[0.04]"
                    >
                      <span className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]">
                        <span className="text-[8px] font-bold uppercase text-rose-300">
                          {date.toLocaleDateString(undefined, { month: "short" })}
                        </span>
                        <span className="text-sm font-bold leading-none text-white">{date.getDate()}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-white">{e.title}</span>
                        <span className="block text-[10px] text-slate-500">{countdown(e.startsAt).text} · {e.host.nickname}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <div className="panel p-4">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="flame" className="h-4 w-4 text-rose-300" />
              Trending tags
            </h3>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {trendingTags.map(([tag, count]) => (
                <button key={tag} onClick={() => setQ(tag)} className="chip">
                  #{tag}
                  <span className="text-[9px] text-slate-500">{count}</span>
                </button>
              ))}
              {trendingTags.length === 0 && <p className="text-xs text-slate-500">Tags will appear as rooms grow.</p>}
            </div>
          </div>

          {giftLeaders.length > 0 && (
            <div className="panel p-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                  <Icon name="gift" className="h-4 w-4 text-fuchsia-300" />
                  Gifters this week
                </h3>
                <Link to="/stars" className="text-[11px] font-semibold text-violet-300 hover:text-violet-200">
                  StarGifts
                </Link>
              </div>
              <div className="mt-3 space-y-1.5">
                {giftLeaders.slice(0, 3).map((g, i) => (
                  <Link key={g.userId} to={`/u/${g.userId}`} className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 hover:bg-white/[0.04]">
                    <span className="w-4 text-center text-xs font-bold text-slate-500">{i + 1}</span>
                    <Avatar name={g.nickname} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">{g.nickname}</span>
                    <span className="flex items-center gap-1 text-[11px] font-bold text-amber-200">
                      <Icon name="coin" className="h-3 w-3" />
                      {formatNumber(g.credits)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="panel p-4">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="clock" className="h-4 w-4 text-emerald-300" />
              Quiet hours
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Late Night Talks opens after midnight with soft voices and no judgment. Bring headphones.
            </p>
            <Link
              to={channels.find((c) => c.id === "ch-late-night") ? "/g/ch-late-night" : "/discover"}
              className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-violet-300 hover:text-violet-200"
            >
              Visit the room
              <Icon name="arrowRight" className="h-3 w-3" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
