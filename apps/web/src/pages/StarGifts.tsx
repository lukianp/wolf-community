import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import GiftPicker, { type GiftRecipient } from "../components/GiftPicker";
import Icon from "../components/Icon";
import PageHeader from "../components/PageHeader";
import Spinner from "../components/Spinner";
import { RarityBadge, rarityText, VipBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { formatCredits, formatNumber, timeAgo } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import type { Charm, Gift, LeaderboardRow, User } from "../lib/types";

type GiftLeaderRow = {
  userId: string;
  nickname: string;
  vipTier: string;
  level: number;
  equippedCharm: string | null;
  equippedFrame: string | null;
  credits: number;
  count: number;
};

type GiftBoard = {
  topGifters: GiftLeaderRow[];
  topReceivers: GiftLeaderRow[];
  totalCredits: number;
};

const RARITY_ORDER = ["legendary", "epic", "rare", "common"];

export default function StarGifts() {
  const { user } = useAuth();
  const { show } = useToast();
  const [catalog, setCatalog] = useState<Charm[]>([]);
  const [board, setBoard] = useState<GiftBoard | null>(null);
  const [recent, setRecent] = useState<Gift[]>([]);
  const [recipients, setRecipients] = useState<GiftRecipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [boardTab, setBoardTab] = useState<"gifters" | "receivers">("gifters");
  const [rarity, setRarity] = useState("all");
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      request<Charm[]>("gift catalog"),
      request<GiftBoard>("gift leaderboard", { period: "week" }).catch(() => null),
      request<Gift[]>("gift recent").catch(() => []),
      user ? request<Array<User & { online?: boolean }>>("contact list").catch(() => []) : Promise.resolve([]),
      request<LeaderboardRow[]>("leaderboard top", { metric: "reputation" }).catch(() => []),
    ])
      .then(([charms, leaderboard, gifts, contacts, board2]) => {
        setCatalog(charms);
        setBoard(leaderboard);
        setRecent(gifts.slice(0, 8));
        const fromContacts: GiftRecipient[] = contacts.map((c) => ({
          id: c.id,
          nickname: c.nickname,
          vipTier: c.vipTier,
          level: c.level,
          equippedFrame: c.equippedFrame ?? null,
        }));
        const fromBoard: GiftRecipient[] = board2
          .filter((r) => r.userId !== user?.id && !fromContacts.some((c) => c.id === r.userId))
          .map((r) => ({
            id: r.userId,
            nickname: r.nickname,
            vipTier: r.vipTier,
            level: r.level,
            equippedFrame: r.equippedFrame,
          }));
        setRecipients([...fromContacts, ...fromBoard].slice(0, 12));
      })
      .catch((e) => show(e.message ?? "Could not open the gift shop", "error"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const rarities = useMemo(() => {
    const set = new Set(catalog.map((c) => c.rarity));
    return ["all", ...RARITY_ORDER.filter((r) => set.has(r))];
  }, [catalog]);

  const filtered = useMemo(
    () => (rarity === "all" ? catalog : catalog.filter((c) => c.rarity === rarity)),
    [catalog, rarity],
  );

  const boardRows = boardTab === "gifters" ? board?.topGifters ?? [] : board?.topReceivers ?? [];
  const totalSent = recent.reduce((sum, g) => sum + g.amount, 0);
  const featured = catalog.find((c) => c.rarity === "legendary") ?? catalog[0] ?? null;

  function openGift() {
    if (!user) {
      show("Sign in to send a StarGift", "info");
      return;
    }
    setPickerOpen(true);
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="StarGifts"
        title="Say it with a StarGift"
        subtitle="Every gift is credits, and every credit is reputation. Send a rose for a good set, a galaxy for the best night of the month."
        actions={
          <>
            <Link to="/store" className="btn-ghost btn-sm">
              <Icon name="coin" className="h-3.5 w-3.5" />
              Top up
            </Link>
            <button onClick={() => openGift()} className="btn-vip btn-sm">
              <Icon name="gift" className="h-3.5 w-3.5" />
              Send a gift
            </button>
          </>
        }
      />

      <section className="relative overflow-hidden rounded-3xl border border-fuchsia-400/20 bg-[#0d0713] p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(700px_340px_at_10%_-10%,rgba(217,70,239,.3),transparent_60%),radial-gradient(600px_320px_at_90%_10%,rgba(245,179,1,.22),transparent_60%),radial-gradient(500px_300px_at_50%_120%,rgba(124,58,237,.25),transparent_60%)]" />
        <div className="cover-grid pointer-events-none absolute inset-0 opacity-[0.09]" />
        <div className="relative grid gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-fuchsia-400/30 bg-fuchsia-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-fuchsia-200">
              <Icon name="gift" className="h-3 w-3" />
              Gift economy
            </span>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.05] tracking-tight text-white sm:text-4xl">
              The fastest way to be
              <br />
              <span className="text-gradient-gold">remembered in a room.</span>
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300/80">
              Gifts float across the stage, land in the receiver's reputation and push them up the level ladder. Hosts
              remember the people who show up loud.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button onClick={() => openGift()} className="btn-primary">
                <Icon name="send" className="h-4 w-4" />
                Open the gift shop
              </button>
              <Link to="/leaderboard" className="btn-ghost">
                <Icon name="trophy" className="h-4 w-4" />
                Gifting board
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Gifted this week", value: formatNumber(board?.totalCredits ?? 0), unit: "credits", accent: "text-amber-200" },
              { label: "Recent gifts", value: String(recent.length), unit: "last hour", accent: "text-fuchsia-200" },
              { label: "Gift types", value: String(catalog.length), unit: "in the shop", accent: "text-violet-200" },
              { label: "Your balance", value: user ? formatCredits(user.credits ?? 0) : "—", unit: "credits", accent: "text-emerald-200" },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-white/10 bg-black/25 p-3.5 backdrop-blur">
                <p className={`font-display text-2xl font-bold leading-none ${s.accent}`}>{s.value}</p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{s.unit}</p>
                <p className="mt-1.5 text-[10px] text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {featured && (
        <section className="panel relative flex flex-col gap-4 overflow-hidden p-5 sm:flex-row sm:items-center">
          <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-amber-400/15 blur-3xl" />
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/25 bg-amber-400/10 text-4xl shadow-gold">
              {featured.emoji}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200/80">Gift of the week</span>
                <RarityBadge rarity={featured.rarity} />
              </div>
              <h3 className="mt-1 font-display text-xl font-semibold text-white">{featured.name}</h3>
              <p className="mt-0.5 max-w-md text-xs leading-relaxed text-slate-400">{featured.description}</p>
            </div>
          </div>
          <div className="sm:ml-auto sm:text-right">
            <p className={`flex items-center gap-1 font-display text-2xl font-bold sm:justify-end ${rarityText(featured.rarity)}`}>
              <Icon name="coin" className="h-4 w-4" />
              {formatCredits(featured.price)}
            </p>
            <button onClick={() => openGift()} className="btn-vip btn-sm mt-2">
              Send {featured.emoji}
            </button>
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
        <section>
          <div className="flex flex-wrap items-center gap-1.5">
            {rarities.map((r) => (
              <button key={r} onClick={() => setRarity(r)} className={`chip ${rarity === r ? "chip-active" : ""}`}>
                {r === "all" ? "All gifts" : r.charAt(0).toUpperCase() + r.slice(1)}
              </button>
            ))}
            <span className="ml-auto text-[11px] font-medium text-slate-500">{filtered.length} gifts</span>
          </div>

          {loading ? (
            <Spinner label="Unpacking the gift shop…" />
          ) : filtered.length === 0 ? (
            <div className="mt-4">
              <EmptyState icon="gift" title="No gifts on this shelf" description="Try another rarity — the shop restocks every season." />
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((c) => (
                <div key={c.id} className="panel panel-hover group flex flex-col p-4">
                  <div className="flex items-start justify-between">
                    <span className="text-4xl transition duration-300 group-hover:scale-110 group-hover:-rotate-6">{c.emoji}</span>
                    <RarityBadge rarity={c.rarity} />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-white">{c.name}</h3>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">{c.description}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <span className={`flex items-center gap-1 text-xs font-bold ${rarityText(c.rarity)}`}>
                      <Icon name="coin" className="h-3.5 w-3.5" />
                      {formatCredits(c.price)}
                    </span>
                    <button onClick={() => openGift()} className="btn-ghost btn-sm">
                      Send
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <section className="panel mt-5 p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <Icon name="activity" className="h-4 w-4 text-fuchsia-300" />
                Live gift feed
              </h3>
              <span className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Streaming
              </span>
            </div>
            {recent.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-6 text-center text-xs text-slate-500">
                Quiet in the shop right now. Be the first gift on the board.
              </p>
            ) : (
              <div className="mt-3 space-y-1.5">
                {recent.map((g) => (
                  <div key={g.id} className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 transition hover:bg-white/[0.03]">
                    <span className="text-xl">{g.charm?.emoji ?? "🎁"}</span>
                    <Link to={`/u/${g.from.id}`} className="flex min-w-0 items-center gap-2">
                      <Avatar name={g.from.nickname} frame={g.from.equippedFrame} size="xs" />
                      <span className="truncate text-[11px] font-semibold text-slate-200">{g.from.nickname}</span>
                    </Link>
                    <Icon name="arrowRight" className="h-3 w-3 shrink-0 text-slate-600" />
                    <Link to={`/u/${g.to.id}`} className="flex min-w-0 items-center gap-2">
                      <Avatar name={g.to.nickname} frame={g.to.equippedFrame} size="xs" />
                      <span className="truncate text-[11px] font-semibold text-slate-200">{g.to.nickname}</span>
                    </Link>
                    <span className="ml-auto shrink-0 text-[10px] font-bold text-amber-200">{formatCredits(g.amount)}</span>
                    <span className="hidden w-14 shrink-0 text-right text-[10px] text-slate-600 sm:block">{timeAgo(g.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 border-t border-white/[0.06] pt-2 text-[10px] text-slate-600">
              {formatNumber(totalSent)} credits moved in the last {recent.length} gifts.
            </p>
          </section>
        </section>

        <aside className="space-y-4 self-start xl:sticky xl:top-24">
          <div className="panel overflow-hidden">
            <div className="flex items-center gap-1 border-b border-white/[0.06] p-1.5">
              {(["gifters", "receivers"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setBoardTab(t)}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                    boardTab === t ? "bg-white/10 text-white" : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {t === "gifters" ? "Top gifters" : "Top receivers"}
                </button>
              ))}
            </div>
            <div className="p-2">
              {boardRows.map((row, i) => (
                <Link
                  key={row.userId}
                  to={`/u/${row.userId}`}
                  className="flex items-center gap-2.5 rounded-xl px-2 py-2 transition hover:bg-white/[0.04]"
                >
                  <span className={`w-4 text-center text-[11px] font-bold ${i === 0 ? "text-amber-300" : "text-slate-600"}`}>
                    {i + 1}
                  </span>
                  <Avatar name={row.nickname} frame={row.equippedFrame} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-white">
                      {row.nickname}
                      <VipBadge tier={row.vipTier} showLabel={false} />
                    </p>
                    <p className="text-[10px] text-slate-500">
                      LV {row.level} · {row.count} gifts
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold text-amber-200">{formatCredits(row.credits)}</span>
                </Link>
              ))}
              {boardRows.length === 0 && (
                <p className="px-3 py-6 text-center text-[11px] text-slate-500">No gifts this week yet.</p>
              )}
            </div>
            <Link
              to="/leaderboard"
              className="block border-t border-white/[0.06] px-3 py-2 text-center text-[10px] font-semibold text-violet-300 hover:text-violet-200"
            >
              See the full gifting board
            </Link>
          </div>

          <div className="panel p-4">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="shield" className="h-4 w-4 text-emerald-300" />
              How StarGifts work
            </h3>
            <ol className="mt-2.5 space-y-2 text-[11px] leading-relaxed text-slate-400">
              <li className="flex gap-2">
                <span className="font-bold text-fuchsia-300">1.</span> Credits buy gifts. Top up or earn them in missions.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-fuchsia-300">2.</span> The receiver keeps the gift as a charm and gains
                reputation.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-fuchsia-300">3.</span> Reputation levels unlock frames, themes and VIP
                perks.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-fuchsia-300">4.</span> Big gifts show up on the stage — the room sees
                who sent it.
              </li>
            </ol>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-amber-300/25 bg-gradient-to-br from-amber-400/20 via-[#141021] to-[#0b0814] p-4">
            <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-amber-400/20 blur-3xl" />
            <p className="relative text-[10px] font-bold uppercase tracking-[0.16em] text-amber-200/80">Gift budget</p>
            <p className="relative mt-1 font-display text-2xl font-bold text-white">{formatCredits(user?.credits ?? 0)}</p>
            <p className="relative mt-1 text-[11px] leading-relaxed text-slate-400">
              Credits left. A rose is 25 — a galaxy is 1,500. Go make someone's night.
            </p>
            <Link to="/store" className="btn-vip btn-sm relative mt-3 w-full">
              <Icon name="coin" className="h-3.5 w-3.5" />
              Top up credits
            </Link>
          </div>
        </aside>
      </div>

      <GiftPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        recipients={recipients}
        defaultRecipientId={recipients[0]?.id}
        onSent={(gift) => {
          setRecent((prev) => [gift, ...prev].slice(0, 8));
          show("Gift sent — the room saw it.", "success");
        }}
      />
    </div>
  );
}
