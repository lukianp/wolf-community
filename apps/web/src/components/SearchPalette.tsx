import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import Avatar from "./Avatar";
import CoverArt from "./CoverArt";
import Icon from "./Icon";
import { LiveBadge } from "./Badge";
import { request } from "../socket";
import { categoryMeta } from "../lib/format";
import type { SearchResults } from "../lib/types";

type FlatItem = { key: string; to: string };

export default function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
    setQ("");
    setResults(null);
    setActive(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    if (!term) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      request<SearchResults>("search all", { q: term })
        .then((r) => {
          setResults(r);
          setActive(0);
        })
        .catch(() => setResults(null))
        .finally(() => setLoading(false));
    }, 220);
    return () => clearTimeout(timer);
  }, [q, open]);

  const flat = useMemo<FlatItem[]>(() => {
    if (!results) return [];
    return [
      ...results.channels.map((c) => ({ key: `c-${c.id}`, to: `/g/${c.id}` })),
      ...results.users.map((u) => ({ key: `u-${u.id}`, to: `/u/${u.id}` })),
      ...results.events.map((e) => ({
        key: `e-${e.id}`,
        to: e.channelId ? `/g/${e.channelId}` : "/events",
      })),
    ];
  }, [results]);

  function go(to: string) {
    navigate(to);
    onClose();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, Math.max(0, flat.length - 1)));
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    }
    if (e.key === "Enter" && flat[active]) {
      e.preventDefault();
      go(flat[active].to);
    }
  }

  if (!open) return null;

  const suggestions = ["music", "Majlis", "Luna", "VIP", "gaming", "open mic"];

  return (
    <div className="fixed inset-0 z-[110] flex items-start justify-center p-4 pt-[8vh] sm:pt-[12vh]">
      <div className="fade-in absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="panel-strong pop-in relative flex max-h-[76vh] w-full max-w-2xl flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3.5">
          <Icon name="search" className="h-5 w-5 shrink-0 text-slate-500" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search rooms, people, events…"
            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
          />
          <button onClick={onClose} className="hidden rounded-lg border border-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 sm:block">
            ESC
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {!q.trim() && (
            <div className="p-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Try searching for</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button key={s} onClick={() => setQ(s)} className="chip">
                    <Icon name="search" className="h-3 w-3" />
                    {s}
                  </button>
                ))}
              </div>
              <div className="mt-5 grid gap-1 sm:grid-cols-2">
                {[
                  { to: "/discover", label: "Discover rooms", icon: "compass" as const },
                  { to: "/missions", label: "Daily missions", icon: "sparkles" as const },
                  { to: "/events", label: "Live events", icon: "calendar" as const },
                  { to: "/leaderboard", label: "Leaderboard", icon: "trophy" as const },
                  { to: "/store", label: "Credits & cosmetics", icon: "store" as const },
                  { to: "/vip", label: "VIP membership", icon: "crown" as const },
                ].map((item) => (
                  <button
                    key={item.to}
                    onClick={() => go(item.to)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-violet-300">
                      <Icon name={item.icon} className="h-4 w-4" />
                    </span>
                    {item.label}
                    <Icon name="arrowRight" className="ml-auto h-3.5 w-3.5 text-slate-600" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {q.trim() && loading && (
            <div className="flex items-center gap-2 px-4 py-6 text-sm text-slate-400">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-violet-400/30 border-t-violet-400" />
              Searching…
            </div>
          )}

          {q.trim() && !loading && results && flat.length === 0 && (
            <div className="px-4 py-10 text-center text-sm text-slate-400">
              Nothing matched <span className="font-semibold text-white">“{q.trim()}”</span>. Try a different word.
            </div>
          )}

          {results && flat.length > 0 && (
            <div className="space-y-3 p-1">
              {results.channels.length > 0 && (
                <div>
                  <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">Rooms</p>
                  {results.channels.map((c, i) => (
                    <button
                      key={c.id}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(`/g/${c.id}`)}
                      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
                        active === i ? "bg-violet-500/15" : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <CoverArt coverKey={c.cover} className="h-10 w-10 shrink-0 rounded-lg" grid={false}>
                        <span className="absolute inset-0 flex items-center justify-center text-base">
                          {categoryMeta(c.category).icon}
                        </span>
                      </CoverArt>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-white">{c.name}</span>
                          {c.isVipOnly && <Icon name="crown" className="h-3 w-3 text-amber-300" />}
                        </span>
                        <span className="block truncate text-[11px] text-slate-500">{c.description}</span>
                      </span>
                      <span className="shrink-0 text-[11px] font-semibold text-slate-400">{c.online} online</span>
                    </button>
                  ))}
                </div>
              )}

              {results.users.length > 0 && (
                <div>
                  <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">People</p>
                  {results.users.map((u, idx) => {
                    const i = results.channels.length + idx;
                    return (
                      <button
                        key={u.id}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => go(`/u/${u.id}`)}
                        className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
                          active === i ? "bg-violet-500/15" : "hover:bg-white/[0.04]"
                        }`}
                      >
                        <Avatar name={u.nickname} src={u.avatarUrl} frame={u.equippedFrame} size="sm" online={u.online} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-white">{u.nickname}</span>
                          <span className="block text-[11px] text-slate-500">Level {u.level} · {u.reputationPoints.toLocaleString()} rep</span>
                        </span>
                        {u.vipTier !== "free" && (
                          <span className="badge-vip">
                            <Icon name="crown" className="h-3 w-3" />
                            {u.vipTier}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {results.events.length > 0 && (
                <div>
                  <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">Events</p>
                  {results.events.map((e, idx) => {
                    const i = results.channels.length + results.users.length + idx;
                    return (
                      <button
                        key={e.id}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => go(e.channelId ? `/g/${e.channelId}` : "/events")}
                        className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
                          active === i ? "bg-violet-500/15" : "hover:bg-white/[0.04]"
                        }`}
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.05] text-lg">
                          {categoryMeta(e.category).icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-white">{e.title}</span>
                          <span className="block text-[11px] text-slate-500">Hosted by {e.host.nickname}</span>
                        </span>
                        {e.isLive && <LiveBadge />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-white/[0.07] px-4 py-2 text-[10px] font-medium text-slate-500">
          <span className="flex items-center gap-1">
            <kbd className="rounded border border-white/10 bg-white/[0.04] px-1 py-0.5">↑</kbd>
            <kbd className="rounded border border-white/10 bg-white/[0.04] px-1 py-0.5">↓</kbd>
            to navigate
          </span>
          <span className="flex items-center gap-1">
            <kbd className="rounded border border-white/10 bg-white/[0.04] px-1 py-0.5">↵</kbd>
            to open
          </span>
          <span className="ml-auto flex items-center gap-1">
            <Icon name="search" className="h-3 w-3" />
            Search across the pack
          </span>
        </div>
      </div>
    </div>
  );
}
