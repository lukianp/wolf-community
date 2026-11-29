import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import Icon, { type IconName } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import Spinner from "../components/Spinner";
import StatTile from "../components/StatTile";
import { VipBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { formatCredits, formatNumber, timeAgo } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";

type AdminStats = {
  users: number;
  channels: number;
  messages: number;
  gifts: number;
  creditsCirculating: number;
  online: number;
  topChannels: { id: string; name: string; members: number; messages: number }[];
  recentUsers: { id: string; nickname: string; vipTier: string; level: number; createdAt: string }[];
};

const SYSTEM_ROWS: { label: string; value: string; icon: IconName; ok: boolean }[] = [
  { label: "Socket gateway", value: "Connected · in-memory stage", icon: "wifi", ok: true },
  { label: "Postgres", value: "localhost:5433 · wolf", icon: "database", ok: true },
  { label: "Redis", value: "localhost:6380 · cache", icon: "server", ok: true },
  { label: "Voice SFU", value: "Demo mode — no media server", icon: "mic", ok: false },
  { label: "Payments", value: "Demo checkout — no card charged", icon: "coin", ok: false },
];

export default function Admin() {
  const { user } = useAuth();
  const { show } = useToast();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [banner, setBanner] = useState("");
  const [savedBanner, setSavedBanner] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    Promise.all([
      request<AdminStats>("admin stats"),
      request<{ message: string }>("admin dashboard get message").catch(() => ({ message: "" })),
    ])
      .then(([s, b]) => {
        setStats(s);
        setBanner(b.message);
        setSavedBanner(b.message);
      })
      .catch((e) => show(e.message ?? "Could not load the dashboard", "error"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveBanner() {
    setSaving(true);
    try {
      const res = await request<{ ok: boolean; message: string }>("admin dashboard update message", {
        message: banner.trim(),
      });
      setSavedBanner(res.message);
      show("Banner updated for everyone.", "success");
    } catch (e: any) {
      show(e.message ?? "Could not update the banner", "error");
    } finally {
      setSaving(false);
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-violet-300">
          <Icon name="shield" className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-xl font-semibold text-white">Admin is behind the door</h1>
        <p className="mt-1 text-sm text-slate-400">Sign in to see platform stats and change the announcement banner.</p>
        <Link to="/login" className="btn-primary btn-sm mt-4">
          Log in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Control room"
        title="Admin"
        subtitle="The numbers behind the pack: who is here, what is moving and what the banner says today. Demo build — no role gate."
        actions={
          <button onClick={load} className="btn-ghost btn-sm">
            <Icon name="refresh" className="h-3.5 w-3.5" />
            Refresh
          </button>
        }
      />

      {loading && !stats ? (
        <Spinner label="Reading the control room…" />
      ) : stats ? (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile icon="users" label="Members" value={formatNumber(stats.users)} hint={`${stats.online} online`} />
            <StatTile icon="mic" label="Rooms" value={formatNumber(stats.channels)} accent="sky" />
            <StatTile icon="message" label="Messages" value={formatNumber(stats.messages)} accent="emerald" />
            <StatTile icon="gift" label="Gifts sent" value={formatNumber(stats.gifts)} accent="rose" />
          </section>

          <section className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <div className="panel p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                  <Icon name="zap" className="h-4 w-4 text-amber-300" />
                  Announcement banner
                </h2>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                  {savedBanner ? "Live" : "Hidden"}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Shown across the top of every page until dismissed. Push the save and every open session updates in
                real time.
              </p>
              <textarea
                value={banner}
                onChange={(e) => setBanner(e.target.value)}
                rows={3}
                maxLength={200}
                placeholder="e.g. Friday night: Arabic majlis at 9pm, 2,000 credits in gifts."
                className="input mt-3 resize-none"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] text-slate-600">{banner.length}/200 characters</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setBanner("")}
                    disabled={!banner || saving}
                    className="btn-ghost btn-sm"
                  >
                    Clear
                  </button>
                  <button
                    onClick={saveBanner}
                    disabled={saving || banner.trim() === savedBanner}
                    className="btn-primary btn-sm"
                  >
                    {saving ? "Publishing…" : "Publish banner"}
                  </button>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">Preview</p>
                <div className="mt-2 flex items-center gap-2 rounded-lg border border-violet-400/20 bg-violet-500/[0.08] px-3 py-2">
                  <Icon name="sparkles" className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                  <p className="min-w-0 flex-1 truncate text-[11px] text-slate-300">
                    {banner.trim() || "Nothing to announce — the banner is hidden."}
                  </p>
                  <Icon name="x" className="h-3 w-3 shrink-0 text-slate-600" />
                </div>
              </div>
            </div>

            <div className="panel p-5">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                <Icon name="coin" className="h-4 w-4 text-amber-300" />
                Economy
              </h2>
              <p className="mt-3 font-display text-3xl font-bold text-white">{formatCredits(stats.creditsCirculating)}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">credits in circulation</p>
              <div className="mt-4 space-y-2 border-t border-white/[0.07] pt-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Gifts per member</span>
                  <span className="font-semibold text-white">
                    {stats.users ? (stats.gifts / stats.users).toFixed(1) : "0.0"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Messages per room</span>
                  <span className="font-semibold text-white">
                    {stats.channels ? Math.round(stats.messages / stats.channels) : 0}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Online now</span>
                  <span className="font-semibold text-emerald-300">{stats.online}</span>
                </div>
              </div>
              <Link to="/store" className="btn-ghost btn-sm mt-4 w-full">
                <Icon name="store" className="h-3.5 w-3.5" />
                Open the store
              </Link>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                <h2 className="font-display text-sm font-semibold text-white">Biggest rooms</h2>
                <Link to="/discover" className="text-[10px] font-semibold text-violet-300 hover:text-violet-200">
                  Discover
                </Link>
              </div>
              <div className="divide-y divide-white/[0.04]">
                {stats.topChannels.map((c, i) => (
                  <Link key={c.id} to={`/g/${c.id}`} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-white/[0.03]">
                    <span className={`w-5 text-center text-xs font-bold ${i === 0 ? "text-amber-300" : "text-slate-600"}`}>
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{c.name}</p>
                      <p className="text-[10px] text-slate-500">
                        {formatNumber(c.members)} members · {formatNumber(c.messages)} messages
                      </p>
                    </div>
                    <Icon name="chevronRight" className="h-4 w-4 text-slate-600" />
                  </Link>
                ))}
                {stats.topChannels.length === 0 && (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">No rooms yet.</p>
                )}
              </div>
            </div>

            <div className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                <h2 className="font-display text-sm font-semibold text-white">Newest members</h2>
                <Link to="/contacts" className="text-[10px] font-semibold text-violet-300 hover:text-violet-200">
                  Contacts
                </Link>
              </div>
              <div className="divide-y divide-white/[0.04]">
                {stats.recentUsers.map((u) => (
                  <Link key={u.id} to={`/u/${u.id}`} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-white/[0.03]">
                    <Avatar name={u.nickname} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-white">
                        {u.nickname}
                        <VipBadge tier={u.vipTier} showLabel={false} />
                      </p>
                      <p className="text-[10px] text-slate-500">
                        LV {u.level} · joined {timeAgo(u.createdAt)}
                      </p>
                    </div>
                    <Icon name="chevronRight" className="h-4 w-4 text-slate-600" />
                  </Link>
                ))}
                {stats.recentUsers.length === 0 && (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">No members yet.</p>
                )}
              </div>
            </div>
          </section>

          <section className="panel p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <Icon name="server" className="h-4 w-4 text-sky-300" />
              System status
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {SYSTEM_ROWS.map((row) => (
                <div key={row.label} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                      row.ok
                        ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-300"
                        : "border-amber-400/20 bg-amber-400/10 text-amber-300"
                    }`}
                  >
                    <Icon name={row.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white">{row.label}</p>
                    <p className="truncate text-[10px] text-slate-500">{row.value}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                      row.ok
                        ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-300"
                        : "border-amber-400/25 bg-amber-400/10 text-amber-200"
                    }`}
                  >
                    {row.ok ? "Up" : "Demo"}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-slate-600">
              Demo build: stage seats, gifts and missions live in the API process. Voice, payments and game runtimes are
              simulated by design.
            </p>
          </section>
        </>
      ) : (
        <p className="text-sm text-slate-400">Dashboard unavailable.</p>
      )}
    </div>
  );
}
