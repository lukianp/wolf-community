import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import Icon, { type IconName } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import Spinner from "../components/Spinner";
import { RarityBadge, rarityText, VipBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { formatCredits, formatNumber } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import type { Charm, InventoryItem, Product, User } from "../lib/types";

const KIND_TABS: { id: string; label: string; icon: IconName }[] = [
  { id: "all", label: "Everything", icon: "sparkles" },
  { id: "charm", label: "Charms", icon: "gift" },
  { id: "frame", label: "Frames", icon: "user" },
  { id: "cosmetic", label: "Cosmetics", icon: "star" },
  { id: "theme", label: "Themes", icon: "eye" },
  { id: "mic", label: "Mic skins", icon: "mic" },
  { id: "badge", label: "Badges", icon: "shield" },
];

export default function Charms() {
  const { user, token, setAuth } = useAuth();
  const { show } = useToast();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [charms, setCharms] = useState<Charm[]>([]);
  const [tab, setTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");

  function load() {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      request<InventoryItem[]>("user inventory").catch(() => []),
      request<Product[]>("store product list").catch(() => []),
      request<Charm[]>("gift catalog").catch(() => []),
    ])
      .then(([inv, prods, catalog]) => {
        setInventory(inv);
        setProducts(prods);
        setCharms(catalog);
      })
      .catch((e) => show(e.message ?? "Could not open your collection", "error"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, token]);

  const charmMap = useMemo(() => new Map(charms.map((c) => [c.id, c])), [charms]);

  const owned = useMemo(
    () => (tab === "all" ? inventory : inventory.filter((i) => i.kind === tab)),
    [inventory, tab],
  );

  const equipped = inventory.filter((i) => i.equipped);
  const equippedCharm = equipped.find((i) => i.kind === "charm");
  const charmEmoji = equippedCharm
    ? charmMap.get(equippedCharm.itemId)?.emoji ?? equippedCharm.icon ?? "✨"
    : user?.equippedCharm
      ? charmMap.get(user.equippedCharm)?.emoji ?? "✨"
      : null;

  const shop = useMemo(() => {
    const ownedIds = new Set(inventory.map((i) => i.itemId));
    return products.filter((p) => !ownedIds.has(p.id) && (tab === "all" || p.kind === tab));
  }, [products, inventory, tab]);

  async function equip(item: InventoryItem) {
    if (!user) return;
    setBusy(item.itemId);
    try {
      const res = await request<{ user: User; items: InventoryItem[] }>("user equip item", { itemId: item.itemId });
      if (token) setAuth(token, res.user);
      setInventory(res.items);
      show(`${item.icon || "✨"} ${item.name} equipped.`, "success");
    } catch (e: any) {
      show(e.message ?? "Could not equip that item", "error");
    } finally {
      setBusy("");
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-16">
        <EmptyState
          icon="sparkles"
          title="Your collection is waiting"
          description="Sign in to see the charms, frames and themes you own — and equip them everywhere you go."
          action={
            <div className="flex gap-2">
              <Link to="/login" className="btn-primary btn-sm">
                Log in
              </Link>
              <Link to="/store" className="btn-ghost btn-sm">
                Browse the store
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Your look"
        title="Charms & frames"
        subtitle="What you wear follows you into every room: the chat, the stage, the leaderboard. Equip one of each kind."
        actions={
          <>
            <Link to="/stars" className="btn-ghost btn-sm">
              <Icon name="gift" className="h-3.5 w-3.5" />
              Gift shop
            </Link>
            <Link to="/store" className="btn-primary btn-sm">
              <Icon name="store" className="h-3.5 w-3.5" />
              Get more
            </Link>
          </>
        }
      />

      <section className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="panel relative overflow-hidden p-5">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(400px_240px_at_10%_0%,rgba(139,92,246,.22),transparent_60%),radial-gradient(360px_220px_at_100%_100%,rgba(217,70,239,.18),transparent_60%)]" />
          <div className="relative flex flex-col items-center py-2 text-center">
            <div className="relative">
              <Avatar
                name={user.nickname}
                src={user.avatarUrl}
                frame={user.equippedFrame}
                size="2xl"
                online
              />
              {charmEmoji && (
                <span className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#141022] text-lg shadow-lg">
                  {charmEmoji}
                </span>
              )}
            </div>
            <p className="mt-3 flex items-center justify-center gap-1.5 font-display text-lg font-semibold text-white">
              {user.nickname}
              <VipBadge tier={user.vipTier} showLabel={false} />
            </p>
            <p className="text-[11px] text-slate-500">
              LV {user.level} · {formatNumber(user.reputationPoints)} reputation
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              <span className="badge-verified">
                <Icon name="sparkles" className="h-3 w-3" />
                {equipped.length} equipped
              </span>
              <span className="badge-level">{inventory.length} owned</span>
            </div>
            <p className="mt-3 max-w-xs text-[11px] leading-relaxed text-slate-500">
              This is how you appear in chat, on stage and on the boards. Frames wrap your avatar; charms sit on the
              corner.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "Owned", value: String(inventory.length), hint: "in your collection", icon: "sparkles" as IconName, accent: "text-violet-300 border-violet-400/20 bg-violet-500/10" },
            { label: "Equipped", value: String(equipped.length), hint: "showing now", icon: "check" as IconName, accent: "text-emerald-300 border-emerald-400/20 bg-emerald-500/10" },
            { label: "In the shop", value: String(products.length), hint: "still to collect", icon: "store" as IconName, accent: "text-amber-300 border-amber-400/20 bg-amber-400/10" },
          ].map((s) => (
            <div key={s.label} className="panel flex flex-col p-4">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${s.accent}`}>
                <Icon name={s.icon} className="h-4 w-4" />
              </span>
              <p className="mt-3 font-display text-2xl font-semibold text-white">{s.value}</p>
              <p className="text-[11px] font-semibold text-slate-400">{s.label}</p>
              <p className="text-[10px] text-slate-600">{s.hint}</p>
            </div>
          ))}
          <div className="panel col-span-full flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-300/20 bg-amber-400/10 text-amber-300">
              <Icon name="coin" className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">{formatCredits(user.credits ?? 0)} credits</p>
              <p className="text-[10px] text-slate-500">Spend on frames, charms and themes in the store.</p>
            </div>
            <Link to="/store" className="btn-vip btn-sm">
              Top up
            </Link>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-1.5">
        {KIND_TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`chip ${tab === t.id ? "chip-active" : ""}`}>
            <Icon name={t.icon} className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Spinner label="Opening your wardrobe…" />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section>
            <h2 className="font-display text-base font-semibold text-white">Your collection</h2>
            {owned.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  icon="sparkles"
                  compact
                  title={inventory.length === 0 ? "Nothing owned yet" : "Nothing in this category"}
                  description={
                    inventory.length === 0
                      ? "Win a charm, buy a frame, or claim a mission reward. Your first cosmetic is usually a gift."
                      : "Switch the tab or pick something up from the shop on the right."
                  }
                  action={
                    <Link to="/store" className="btn-primary btn-sm">
                      Open the store
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {owned.map((item) => {
                  const charm = charmMap.get(item.itemId);
                  const isOn = item.equipped;
                  return (
                    <div
                      key={item.id}
                      className={`panel relative flex flex-col p-4 ${isOn ? "border-emerald-400/25 bg-emerald-500/[0.04]" : ""}`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-2xl">
                          {charm?.emoji ?? item.icon ?? "✨"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                            {item.name}
                            {isOn && <span className="badge-verified">On</span>}
                          </p>
                          <p className="text-[10px] capitalize text-slate-500">{item.kind}</p>
                          {charm && <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{charm.description}</p>}
                        </div>
                      </div>
                      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                        <span className="text-[10px] text-slate-600">
                          Acquired {new Date(item.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        </span>
                        <button
                          onClick={() => equip(item)}
                          disabled={Boolean(busy) || isOn}
                          className={isOn ? "btn-ghost btn-sm opacity-60" : "btn-primary btn-sm"}
                        >
                          {isOn ? "Equipped" : busy === item.itemId ? "Equipping…" : "Equip"}
                        </button>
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
                  <Icon name="store" className="h-4 w-4 text-amber-300" />
                  Still to collect
                </h3>
                <Link to="/store" className="text-[10px] font-semibold text-violet-300 hover:text-violet-200">
                  Store
                </Link>
              </div>
              <div className="mt-3 space-y-1.5">
                {shop.slice(0, 6).map((p) => {
                  const gate = user.level < p.reputationLevelGate;
                  return (
                    <Link
                      key={p.id}
                      to="/store"
                      className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2 transition hover:border-white/15"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-lg">
                        {p.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 truncate text-[11px] font-semibold text-white">
                          {p.name}
                          <RarityBadge rarity={p.rarity} />
                        </span>
                        <span className="block text-[10px] capitalize text-slate-500">
                          {p.kind}
                          {gate ? ` · needs LV ${p.reputationLevelGate}` : ""}
                        </span>
                      </span>
                      <span className={`shrink-0 text-[10px] font-bold ${rarityText(p.rarity)}`}>{formatCredits(p.priceCredits)}</span>
                    </Link>
                  );
                })}
                {shop.length === 0 && (
                  <p className="py-4 text-center text-[11px] text-slate-500">
                    You own everything in this category. Show off.
                  </p>
                )}
              </div>
            </div>

            <div className="panel p-4">
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <Icon name="eye" className="h-4 w-4 text-fuchsia-300" />
                How equipping works
              </h3>
              <ul className="mt-2 space-y-2 text-[11px] leading-relaxed text-slate-400">
                <li className="flex gap-2">
                  <span className="font-bold text-violet-300">·</span> One item per kind is active at a time.
                </li>
                <li className="flex gap-2">
                  <span className="font-bold text-violet-300">·</span> Frames wrap your avatar everywhere; charms sit on
                  the corner.
                </li>
                <li className="flex gap-2">
                  <span className="font-bold text-violet-300">·</span> Themes change your room accent; mic skins show
                  while you speak.
                </li>
              </ul>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-violet-400/25 bg-gradient-to-br from-violet-600/25 via-fuchsia-600/10 to-transparent p-4">
              <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-fuchsia-500/20 blur-3xl" />
              <p className="relative text-sm font-semibold text-white">Gifts become charms</p>
              <p className="relative mt-1 text-[11px] leading-relaxed text-slate-400">
                Every gift you receive is added to this collection. The rarer the gift, the louder the corner.
              </p>
              <Link to="/stars" className="btn-ghost btn-sm relative mt-3 w-full">
                <Icon name="gift" className="h-3.5 w-3.5" />
                See the gift catalog
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
