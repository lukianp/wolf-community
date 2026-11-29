import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Avatar from "../components/Avatar";
import CoverArt from "../components/CoverArt";
import EmptyState from "../components/EmptyState";
import Icon, { type IconName } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import Spinner from "../components/Spinner";
import { LiveBadge, VerifiedBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { categoryMeta, countdown, formatNumber } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import type { EventItem } from "../lib/types";

type Filter = "all" | "live" | "upcoming" | "past";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "live", label: "Live now" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
];

function eventState(e: EventItem): Filter {
  if (e.isLive) return "live";
  return new Date(e.startsAt).getTime() > Date.now() ? "upcoming" : "past";
}

function dateBlock(iso: string) {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString(undefined, { day: "2-digit" }),
    month: d.toLocaleDateString(undefined, { month: "short" }).toUpperCase(),
    time: d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
  };
}

export default function Events() {
  const { user } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState("all");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    request<EventItem[]>("event list")
      .then(setEvents)
      .catch((e) => show(e.message ?? "Could not load events", "error"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = useMemo(() => {
    const set = new Set(events.map((e) => e.category));
    return ["all", ...Array.from(set)];
  }, [events]);

  const filtered = useMemo(
    () =>
      events.filter((e) => {
        const state = eventState(e);
        if (filter !== "all" && state !== filter) return false;
        if (category !== "all" && e.category !== category) return false;
        return true;
      }),
    [events, filter, category],
  );

  const live = events.filter((e) => eventState(e) === "live");
  const featured = live[0] ?? events.find((e) => eventState(e) === "upcoming") ?? null;
  const upcoming = events.filter((e) => eventState(e) === "upcoming").slice(0, 4);

  async function join(event: EventItem) {
    if (!user) {
      show("Sign in to join events", "info");
      navigate("/login");
      return;
    }
    setBusy(event.id);
    try {
      const res = await request<{ channelId: string | null }>("event join", { id: event.id });
      setEvents((prev) => prev.map((e) => (e.id === event.id ? { ...e, attendees: e.attendees + 1 } : e)));
      show(`You are in: ${event.title}.`, "success");
      if (res.channelId) navigate(`/g/${res.channelId}`);
    } catch (e: any) {
      show(e.message ?? "Could not join the event", "error");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="What is on tonight"
        title="Events"
        subtitle="Listening parties, tournaments, late-night majlis and premieres. The calendar is the fastest way to find a room with a reason."
        actions={
          <Link to="/create" className="btn-primary btn-sm">
            <Icon name="plus" className="h-3.5 w-3.5" />
            Host an event
          </Link>
        }
      />

      {featured && (
        <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0b0814]">
          <CoverArt coverKey={featured.cover} className="absolute inset-0" glow={false} />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07060d] via-[#07060d]/85 to-[#07060d]/30" />
          <div className="relative grid gap-6 p-6 sm:p-9 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {eventState(featured) === "live" ? <LiveBadge /> : (
                  <span className="badge-role">{countdown(featured.startsAt).text}</span>
                )}
                <span className="rounded-full border border-white/15 bg-black/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  {categoryMeta(featured.category).icon} {categoryMeta(featured.category).label}
                </span>
                {featured.channelName && (
                  <span className="rounded-full border border-white/10 bg-black/25 px-2.5 py-0.5 text-[10px] font-semibold text-slate-400">
                    in {featured.channelName}
                  </span>
                )}
              </div>
              <h2 className="mt-3 max-w-xl font-display text-3xl font-semibold leading-[1.05] tracking-tight text-white sm:text-4xl">
                {featured.title}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300/80">{featured.description}</p>

              <div className="mt-5 flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2.5">
                  <Avatar name={featured.host.nickname} frame={featured.host.equippedFrame} size="md" />
                  <div>
                    <p className="text-xs font-semibold text-white">{featured.host.nickname}</p>
                    <p className="text-[10px] text-slate-500">Host · LV {featured.host.level}</p>
                  </div>
                </div>
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <Icon name="users" className="h-3.5 w-3.5" />
                  {formatNumber(featured.attendees)} going
                </span>
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <Icon name="clock" className="h-3.5 w-3.5" />
                  {new Date(featured.startsAt).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                <button onClick={() => join(featured)} disabled={Boolean(busy)} className="btn-primary">
                  <Icon name="play" className="h-4 w-4" />
                  {busy === featured.id ? "Joining…" : eventState(featured) === "live" ? "Join the live room" : "Reserve a seat"}
                </button>
                {featured.channelId && (
                  <Link to={`/g/${featured.channelId}`} className="btn-ghost">
                    <Icon name="mic" className="h-4 w-4" />
                    Preview the room
                  </Link>
                )}
              </div>
            </div>

            <div className="hidden justify-self-end lg:block">
              <div className="relative w-64 rounded-3xl border border-white/15 bg-black/35 p-5 backdrop-blur">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/80">Doors open</span>
                  <Icon name="calendar" className="h-4 w-4 text-amber-200" />
                </div>
                <p className="mt-3 font-display text-5xl font-bold leading-none text-white">{dateBlock(featured.startsAt).day}</p>
                <p className="mt-1 text-sm font-bold tracking-[0.2em] text-amber-200">{dateBlock(featured.startsAt).month}</p>
                <p className="mt-2 text-xs text-slate-400">{dateBlock(featured.startsAt).time} local time</p>
                <div className="mt-4 border-t border-white/10 pt-3">
                  <div className="flex -space-x-2">
                    {[featured.host.nickname, "Luna", "Omar", "Sara"].map((n, i) => (
                      <Avatar key={`${n}-${i}`} name={n} size="sm" frame={i === 0 ? featured.host.equippedFrame : null} className="ring-2 ring-black/40" />
                    ))}
                  </div>
                  <p className="mt-2 text-[10px] text-slate-500">+{formatNumber(featured.attendees)} in the pack</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTERS.map((f) => (
              <button key={f.id} onClick={() => setFilter(f.id)} className={`chip ${filter === f.id ? "chip-active" : ""}`}>
                {f.id === "live" && <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />}
                {f.label}
              </button>
            ))}
            <span className="ml-auto text-[11px] font-medium text-slate-500">{filtered.length} events</span>
          </div>

          {categories.length > 2 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                    category === c ? "bg-white/10 text-white" : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {c === "all" ? "All categories" : `${categoryMeta(c).icon} ${categoryMeta(c).label}`}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <Spinner label="Checking the calendar…" />
          ) : filtered.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon="calendar"
                title="Nothing on this part of the calendar"
                description="Switch the filter, or be the one who puts something on."
                action={
                  <Link to="/create" className="btn-primary btn-sm">
                    Host something
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {filtered.map((e) => {
                const state = eventState(e);
                const date = dateBlock(e.startsAt);
                const isPast = state === "past";
                return (
                  <div
                    key={e.id}
                    className={`panel panel-hover relative flex flex-col overflow-hidden sm:flex-row ${isPast ? "opacity-70" : ""}`}
                  >
                    <CoverArt coverKey={e.cover} className="relative h-36 shrink-0 sm:h-auto sm:w-52">
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <p className="font-display text-3xl font-bold leading-none text-white drop-shadow">{date.day}</p>
                        <p className="mt-1 text-[10px] font-bold tracking-[0.2em] text-white/80">{date.month}</p>
                        <p className="mt-1 text-[10px] font-semibold text-white/70">{date.time}</p>
                      </div>
                      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-2.5">
                        {state === "live" ? <LiveBadge /> : <span />}
                        <span className="rounded-full border border-white/20 bg-black/35 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur">
                          {categoryMeta(e.category).label}
                        </span>
                      </div>
                    </CoverArt>

                    <div className="flex min-w-0 flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate font-display text-base font-semibold text-white">{e.title}</h3>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                            <span className="flex items-center gap-1.5">
                              <Avatar name={e.host.nickname} frame={e.host.equippedFrame} size="xs" />
                              {e.host.nickname}
                            </span>
                            {e.channelName && (
                              <span className="flex items-center gap-1">
                                <Icon name="mic" className="h-3 w-3" />
                                {e.channelName}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Icon name="users" className="h-3 w-3" />
                              {formatNumber(e.attendees)}
                            </span>
                          </p>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          state === "live"
                            ? "border-rose-400/30 bg-rose-500/10 text-rose-300"
                            : state === "upcoming"
                              ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-300"
                              : "border-white/10 bg-white/[0.03] text-slate-500"
                        }`}>
                          {state === "live" ? "Live" : state === "upcoming" ? countdown(e.startsAt).text : "Ended"}
                        </span>
                      </div>

                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">{e.description}</p>

                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                        <div className="flex items-center gap-1.5">
                          {e.host.vipTier !== "free" && <VerifiedBadge label="Host" />}
                          <span className="text-[10px] text-slate-600">
                            {new Date(e.startsAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {e.channelId && (
                            <Link to={`/g/${e.channelId}`} className="btn-ghost btn-sm">
                              Room
                            </Link>
                          )}
                          <button
                            onClick={() => join(e)}
                            disabled={Boolean(busy) || isPast}
                            className={state === "live" ? "btn-primary btn-sm" : "btn-ghost btn-sm"}
                          >
                            {busy === e.id ? "Joining…" : isPast ? "Ended" : state === "live" ? "Join now" : "Reserve"}
                          </button>
                        </div>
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
              <Icon name="calendar" className="h-4 w-4 text-violet-300" />
              Up next
            </h3>
            <div className="mt-3 space-y-2">
              {upcoming.map((e) => (
                <button
                  key={e.id}
                  onClick={() => join(e)}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2 text-left transition hover:border-white/15"
                >
                  <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-white/10 bg-black/25">
                    <span className="text-xs font-bold leading-none text-white">{dateBlock(e.startsAt).day}</span>
                    <span className="text-[8px] font-bold tracking-wider text-slate-500">{dateBlock(e.startsAt).month}</span>
                  </div>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-semibold text-white">{e.title}</span>
                    <span className="block text-[10px] text-slate-500">{countdown(e.startsAt).text} · {e.host.nickname}</span>
                  </span>
                  <Icon name="chevronRight" className="h-3.5 w-3.5 text-slate-600" />
                </button>
              ))}
              {upcoming.length === 0 && <p className="py-3 text-center text-[11px] text-slate-500">No upcoming events.</p>}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-violet-400/20 bg-gradient-to-br from-violet-600/25 via-fuchsia-600/10 to-transparent p-4">
            <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-fuchsia-500/20 blur-2xl" />
            <h3 className="relative font-display text-sm font-semibold text-white">Put something on</h3>
            <p className="relative mt-1 text-[11px] leading-relaxed text-slate-400">
              Open a room, pick a night and invite your contacts. Events get a featured card on discover.
            </p>
            <Link to="/create" className="btn-primary btn-sm relative mt-3 w-full">
              <Icon name="plus" className="h-3.5 w-3.5" />
              Create a room
            </Link>
          </div>

          <div className="panel p-4">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="clock" className="h-4 w-4 text-sky-300" />
              Time zones
            </h3>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Times are shown in your local zone. Doors usually open ten minutes early — the good seats go first.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
