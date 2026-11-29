import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import Icon, { type IconName } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import Spinner from "../components/Spinner";
import { RarityBadge, rarityText, VipBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { formatCredits, formatNumber, timeAgo } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import type { CreditPackage, Gift, InventoryItem, Product, User } from "../lib/types";

type GiftLeaderRow = {
  userId: string;
  nickname: string;
  vipTier: string;
  level: number;
  equippedFrame: string | null;
  credits: number;
  count: number;
};

type GiftBoard = {
  topGifters: GiftLeaderRow[];
  topReceivers: GiftLeaderRow[];
  totalCredits: number;
};

const KIND_META: Record<string, { label: string; icon: IconName; accent: string }> = {
  charm: { label: "Charms", icon: "gift", accent: "text-fuchsia-300 border-fuchsia-400/25 bg-fuchsia-500/10" },
  frame: { label: "Frames", icon: "user", accent: "text-sky-300 border-sky-400/25 bg-sky-500/10" },
  cosmetic: { label: "Cosmetics", icon: "sparkles", accent: "text-violet-300 border-violet-400/25 bg-violet-500/10" },
  theme: { label: "Themes", icon: "eye", accent: "text-emerald-300 border-emerald-400/25 bg-emerald-500/10" },
  mic: { label: "Mic skins", icon: "mic", accent: "text-amber-300 border-amber-400/25 bg-amber-400/10" },
  badge: { label: "Badges", icon: "shield", accent: "text-rose-300 border-rose-400/25 bg-rose-500/10" },
};

function kindMeta(kind: string) {
  return KIND_META[kind] ?? { label: kind, icon: "store" as IconName, accent: "text-slate-300 border-white/10 bg-white/[0.04]" };
}

export default function Store() {
  const { user, token, setAuth } = useAuth();
  const { show } = useToast();
  const [packages, setPackages] = useState<CreditPackage[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [board, setBoard] = useState<GiftBoard | null>(null);
  const [recent, setRecent] = useState<Gift[]>([]);
  const [kind, setKind] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [purchased, setPurchased] = useState<Product | null>(null);

  function load() {
    setLoading(true);
    Promise.all([
      request<CreditPackage[]>("store credit list"),
      request<Product[]>("store product list"),
      user ? request<InventoryItem[]>("user inventory").catch(() => []) : Promise.resolve([]),
      request<GiftBoard>("gift leaderboard", { period: "week" }).catch(() => null),
      request<Gift[]>("gift recent").catch(() => []),
    ])
      .then(([packs, prods, inv, leaderboard, gifts]) => {
        setPackages(packs);
        setProducts(prods);
        setInventory(inv);
        setBoard(leaderboard);
        setRecent(gifts.slice(0, 6));
      })
      .catch((e) => show(e.message ?? "Could not load the store", "error"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const kinds = useMemo(() => {
    const set = new Set(products.map((p) => p.kind));
    return ["all", ...Array.from(set)];
  }, [products]);

  const filtered = useMemo(
    () => (kind === "all" ? products : products.filter((p) => p.kind === kind)),
    [products, kind],
  );

  const balance = user?.credits ?? 0;
  const equippedIds = new Set(inventory.filter((i) => i.equipped).map((i) => i.itemId));
  const ownedCount = products.filter((p) => p.owned).length;
  const bestPack = packages.reduce<CreditPackage | null>((best, p) => (!best || p.credits > best.credits ? p : best), null);

  async function buyCredits(pack: CreditPackage) {
    if (!user) {
      show("Sign in to top up your credits", "info");
      return;
    }
    setBusy(pack.id);
    try {
      const res = await request<{ user: User; credits: number }>("store purchase credits", { packageId: pack.id });
      if (token) setAuth(token, res.user);
      show(`+${formatNumber(res.credits)} credits added. No card was charged — demo top-up.`, "success");
    } catch (e: any) {
      show(e.message ?? "Top-up failed", "error");
    } finally {
      setBusy("");
    }
  }

  async function buyProduct(product: Product) {
    if (!user) {
      show("Sign in to buy items", "info");
      return;
    }
    setBusy(product.id);
    try {
      const res = await request<{ user: User; item: InventoryItem }>("store purchase product", { productId: product.id });
      if (token) setAuth(token, res.user);
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, owned: true } : p)));
      setInventory((prev) => [res.item, ...prev]);
      setPurchased(product);
      show(`${product.icon} ${product.name} is yours. Equip it from here or your profile.`, "success");
    } catch (e: any) {
      show(e.message ?? "Purchase failed", "error");
    } finally {
      setBusy("");
    }
  }

  async function equip(product: Product) {
    if (!user) return;
    setBusy(product.id);
    try {
      const res = await request<{ user: User; items: InventoryItem[] }>("user equip item", { itemId: product.id });
      if (token) setAuth(token, res.user);
      setInventory(res.items);
      show(`${product.icon} ${product.name} equipped.`, "success");
    } catch (e: any) {
      show(e.message ?? "Could not equip", "error");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Credits & cosmetics"
        title="Store"
        subtitle="Top up, buy a frame, equip a charm. Credits also buy gifts — and gifts buy you reputation."
        actions={
          <>
            <Link to="/stars" className="btn-ghost btn-sm">
              <Icon name="gift" className="h-3.5 w-3.5" />
              StarGifts
            </Link>
            <Link to="/missions" className="btn-primary btn-sm">
              <Icon name="sparkles" className="h-3.5 w-3.5" />
              Earn free credits
            </Link>
          </>
        }
      />

      <section className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <div className="relative overflow-hidden rounded-3xl border border-amber-300/20 bg-[#0c0913] p-5 sm:p-6">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_320px_at_0%_0%,rgba(245,179,1,.25),transparent_60%),radial-gradient(500px_300px_at_100%_100%,rgba(192,38,211,.2),transparent_60%)]" />
          <div className="relative flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="eyebrow text-amber-200/70">Your balance</p>
              <div className="mt-1.5 flex items-end gap-2">
                <p className="font-display text-5xl font-bold leading-none text-white">{formatCredits(balance)}</p>
                <p className="pb-1 text-sm font-semibold text-amber-200/80">credits</p>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {user ? (
                  <>
                    <VipBadge tier={user.vipTier} />
                    <span className="badge-level">LV {user.level}</span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {formatNumber(user.reputationPoints)} reputation
                    </span>
                  </>
                ) : (
                  <Link to="/login" className="btn-primary btn-sm">
                    Sign in to top up
                  </Link>
                )}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Collection</p>
              <p className="mt-1 font-display text-2xl font-semibold text-white">
                {ownedCount}
                <span className="text-sm font-medium text-slate-500"> / {products.length}</span>
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">items owned</p>
            </div>
          </div>
          <div className="relative mt-5 grid grid-cols-3 gap-3 border-t border-white/[0.07] pt-4">
            {[
              { label: "Gifted this week", value: formatNumber(board?.totalCredits ?? 0) },
              { label: "Your credits", value: formatCredits(balance) },
              { label: "Equipped", value: String(equippedIds.size) },
            ].map((s) => (
              <div key={s.label}>
                <p className="font-display text-lg font-semibold text-white">{s.value}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-violet-600/20 via-fuchsia-600/10 to-transparent p-5 sm:p-6">
          <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="relative flex items-center gap-2 text-violet-200">
            <Icon name="sparkles" className="h-4 w-4" />
            <span className="text-[10px] font-bold uppercase tracking-[0.18em]">Best value</span>
          </div>
          {bestPack ? (
            <>
              <h3 className="relative mt-2 font-display text-2xl font-semibold text-white">
                {formatNumber(bestPack.credits)} credits
              </h3>
              <p className="relative mt-1 text-xs leading-relaxed text-slate-400">
                {bestPack.label} — the pack most hosts buy before a big night. Instant, no card.
              </p>
              <div className="relative mt-4 flex flex-wrap items-center gap-2">
                <button onClick={() => buyCredits(bestPack)} disabled={Boolean(busy)} className="btn-primary btn-sm">
                  <Icon name="coin" className="h-3.5 w-3.5" />
                  {busy === bestPack.id ? "Adding…" : `Top up · $${bestPack.priceUsd}`}
                </button>
                <Link to="/vip" className="btn-ghost btn-sm">
                  <Icon name="crown" className="h-3.5 w-3.5" />
                  Or go VIP
                </Link>
              </div>
            </>
          ) : (
            <p className="relative mt-2 text-sm text-slate-400">Loading packs…</p>
          )}
          <p className="relative mt-4 border-t border-white/[0.07] pt-3 text-[10px] leading-relaxed text-slate-500">
            Demo store: credits are added instantly and nothing is charged. In a live build this is where the payment
            sheet would open.
          </p>
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between gap-3">
          <PageHeader eyebrow="Top up" title="Credit packs" subtitle="Buy a pack, then spend it on gifts, frames and charms." />
          <span className="hidden text-[11px] font-medium text-slate-500 sm:block">Instant · demo checkout</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {loading && packages.length === 0
            ? [0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-40 rounded-2xl" />)
            : packages.map((pack) => (
                <div
                  key={pack.id}
                  className={`panel relative flex flex-col overflow-hidden p-4 ${
                    pack.badge ? "border-amber-300/30" : ""
                  }`}
                >
                  {pack.badge && (
                    <span className="absolute right-3 top-3 rounded-full border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200">
                      {pack.badge}
                    </span>
                  )}
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-300/20 bg-amber-400/10 text-amber-300">
                    <Icon name="coin" className="h-5 w-5" />
                  </div>
                  <p className="mt-3 font-display text-2xl font-semibold text-white">{formatNumber(pack.credits)}</p>
                  <p className="text-[11px] font-medium text-slate-500">credits</p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">{pack.label}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {pack.repBonus > 0 && (
                      <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        +{formatNumber(pack.repBonus)} rep
                      </span>
                    )}
                    {pack.webOnly && (
                      <span className="rounded-full border border-violet-400/25 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                        Web only
                      </span>
                    )}
                  </div>
                  <div className="mt-auto pt-4">
                    <div className="flex items-baseline justify-between">
                      <span className="font-display text-lg font-bold text-white">${pack.priceUsd}</span>
                      <span className="text-[10px] text-slate-500">one-time</span>
                    </div>
                    <button
                      onClick={() => buyCredits(pack)}
                      disabled={Boolean(busy) || !user}
                      className={`mt-2 w-full ${pack.badge ? "btn-vip" : "btn-ghost"} btn-sm`}
                    >
                      {busy === pack.id ? "Adding…" : user ? "Top up" : "Sign in"}
                    </button>
                  </div>
                </div>
              ))}
        </div>
      </section>

      {purchased && (
        <div className="pop-in flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-xl">{purchased.icon}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-emerald-50">{purchased.name} added to your collection</p>
            <p className="text-[11px] text-emerald-200/70">Equip it to show it off in every room.</p>
          </div>
          <button
            onClick={() => equip(purchased)}
            disabled={Boolean(busy)}
            className="btn-primary btn-sm"
          >
            Equip now
          </button>
          <button onClick={() => setPurchased(null)} className="icon-btn-sm">
            <Icon name="x" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section>
          <PageHeader eyebrow="Market" title="Cosmetics & collectibles" subtitle="Every item is yours forever. Some need a level — reputation unlocks the good shelf." />
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {kinds.map((k) => (
              <button key={k} onClick={() => setKind(k)} className={`chip ${kind === k ? "chip-active" : ""}`}>
                {k === "all" ? "All items" : kindMeta(k).label}
              </button>
            ))}
            <span className="ml-auto text-[11px] font-medium text-slate-500">{filtered.length} items</span>
          </div>

          {loading && products.length === 0 ? (
            <Spinner label="Opening the market…" />
          ) : filtered.length === 0 ? (
            <div className="mt-4">
              <EmptyState icon="store" title="Nothing on this shelf yet" description="Try another category — the market restocks with every season." />
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {filtered.map((p) => {
                const meta = kindMeta(p.kind);
                const owned = Boolean(p.owned);
                const equipped = equippedIds.has(p.id);
                const gateBlocked = Boolean(user) && user!.level < p.reputationLevelGate;
                const short = Math.max(0, p.priceCredits - balance);
                return (
                  <div
                    key={p.id}
                    className={`panel panel-hover relative flex flex-col overflow-hidden p-4 ${
                      equipped ? "border-emerald-400/25" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-2xl">
                        {p.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-semibold text-white">{p.name}</h3>
                          <RarityBadge rarity={p.rarity} />
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">{p.description}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.accent}`}>
                        <Icon name={meta.icon} className="h-3 w-3" />
                        {meta.label}
                      </span>
                      {p.reputationLevelGate > 0 && (
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          gateBlocked
                            ? "border-rose-400/25 bg-rose-500/10 text-rose-300"
                            : "border-white/10 bg-white/[0.04] text-slate-400"
                        }`}>
                          Level {p.reputationLevelGate}+
                        </span>
                      )}
                      {equipped && <span className="badge-verified">Equipped</span>}
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                      <span className={`flex items-center gap-1 text-sm font-bold ${rarityText(p.rarity)}`}>
                        <Icon name="coin" className="h-3.5 w-3.5" />
                        {formatCredits(p.priceCredits)}
                      </span>
                      {owned ? (
                        equipped ? (
                          <span className="text-[11px] font-semibold text-emerald-300">In use</span>
                        ) : (
                          <button onClick={() => equip(p)} disabled={Boolean(busy)} className="btn-ghost btn-sm">
                            {busy === p.id ? "Equipping…" : "Equip"}
                          </button>
                        )
                      ) : (
                        <button
                          onClick={() => buyProduct(p)}
                          disabled={Boolean(busy) || !user || gateBlocked || short > 0}
                          className={short === 0 && !gateBlocked ? "btn-primary btn-sm" : "btn-ghost btn-sm"}
                          title={
                            !user
                              ? "Sign in to buy"
                              : gateBlocked
                                ? `Requires level ${p.reputationLevelGate}`
                                : short > 0
                                  ? `Need ${formatCredits(short)} more credits`
                                  : "Buy now"
                          }
                        >
                          {busy === p.id
                            ? "Buying…"
                            : !user
                              ? "Sign in"
                              : gateBlocked
                                ? `LV ${p.reputationLevelGate}`
                                : short > 0
                                  ? `Need ${formatCredits(short)}`
                                  : "Buy"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="space-y-4 self-start xl:sticky xl:top-24">
          <div className="panel p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <Icon name="trophy" className="h-4 w-4 text-amber-300" />
                Top gifters
              </h3>
              <Link to="/leaderboard" className="text-[10px] font-semibold text-violet-300 hover:text-violet-200">
                Board
              </Link>
            </div>
            <div className="mt-3 space-y-1">
              {(board?.topGifters ?? []).slice(0, 5).map((row, i) => (
                <Link
                  key={row.userId}
                  to={`/u/${row.userId}`}
                  className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 transition hover:bg-white/[0.04]"
                >
                  <span className={`w-4 text-center text-xs font-bold ${i === 0 ? "text-amber-300" : "text-slate-500"}`}>
                    {i + 1}
                  </span>
                  <Avatar name={row.nickname} frame={row.equippedFrame} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">{row.nickname}</span>
                  <span className="text-[10px] font-bold text-amber-200">{formatCredits(row.credits)}</span>
                </Link>
              ))}
              {(board?.topGifters ?? []).length === 0 && (
                <p className="py-3 text-center text-[11px] text-slate-500">No gifts sent this week yet.</p>
              )}
            </div>
          </div>

          <div className="panel p-4">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="gift" className="h-4 w-4 text-fuchsia-300" />
              Recent gifts
            </h3>
            <div className="mt-3 space-y-2">
              {recent.map((g) => (
                <div key={g.id} className="flex items-center gap-2 text-[11px]">
                  <span className="text-base">{g.charm?.emoji ?? "🎁"}</span>
                  <p className="min-w-0 flex-1 truncate text-slate-400">
                    <span className="font-semibold text-slate-200">{g.from.nickname}</span> →{" "}
                    <span className="font-semibold text-slate-200">{g.to.nickname}</span>
                  </p>
                  <span className="shrink-0 text-[10px] text-slate-600">{timeAgo(g.createdAt)}</span>
                </div>
              ))}
              {recent.length === 0 && <p className="py-3 text-center text-[11px] text-slate-500">No gifts yet.</p>}
            </div>
          </div>

          <div className="panel p-4">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="shield" className="h-4 w-4 text-emerald-300" />
              How credits work
            </h3>
            <ol className="mt-2 space-y-2 text-[11px] leading-relaxed text-slate-400">
              <li className="flex gap-2">
                <span className="font-bold text-violet-300">1.</span> Top up with a pack, or earn credits from missions.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-violet-300">2.</span> Spend them on gifts, frames, charms and themes.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-violet-300">3.</span> Gifts convert into reputation for the receiver — and levels.
              </li>
            </ol>
          </div>

          {!user && (
            <div className="rounded-2xl border border-violet-400/25 bg-violet-500/10 p-4 text-center">
              <p className="text-sm font-semibold text-white">Sign in to spend</p>
              <p className="mt-1 text-[11px] text-slate-400">Your balance, inventory and history live on your account.</p>
              <Link to="/login" className="btn-primary btn-sm mt-3 w-full">
                Log in
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
