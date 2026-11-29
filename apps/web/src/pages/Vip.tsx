import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import ChannelCard from "../components/ChannelCard";
import Icon, { type IconName } from "../components/Icon";
import PageHeader from "../components/PageHeader";
import { useToast } from "../components/Toast";
import { VipBadge } from "../components/Badge";
import { formatCredits } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import type { Channel, VipTier } from "../lib/types";

type Tier = {
  id: VipTier;
  name: string;
  price: number;
  tagline: string;
  accent: string;
  ring: string;
  button: string;
  perks: string[];
};

const TIERS: Tier[] = [
  {
    id: "free",
    name: "Member",
    price: 0,
    tagline: "The pack is open. Come listen.",
    accent: "from-slate-500/20 to-slate-700/10",
    ring: "border-white/10",
    button: "btn-ghost",
    perks: [
      "Join public rooms and listen",
      "Chat in public rooms",
      "Take the mic when a seat opens",
      "Earn reputation and level up",
      "Daily missions and rewards",
    ],
  },
  {
    id: "vip",
    name: "VIP",
    price: 1000,
    tagline: "Skip the queue. Own the room.",
    accent: "from-amber-400/20 via-amber-500/10 to-transparent",
    ring: "border-amber-300/40",
    button: "btn-vip",
    perks: [
      "Everything in Member",
      "Priority mic queue in every room",
      "Access to VIP-only rooms and the gold lounge",
      "Room analytics with 7-day insight",
      "Gold crown beside your name",
      "VIP missions with bigger rewards",
      "Verified room when you host",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    price: 5000,
    tagline: "The whole platform, turned up.",
    accent: "from-pink-500/25 via-fuchsia-500/10 to-transparent",
    ring: "border-pink-400/40",
    button: "btn-primary",
    perks: [
      "Everything in VIP",
      "Premium badge and diamond frame",
      "First seat at every stage",
      "Host VIP-only rooms with a gold door",
      "Early access to new experiences",
      "Double reputation on gift sends",
      "Priority support from the pack team",
    ],
  },
];

const PERKS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "mic",
    title: "Priority mics",
    text: "VIP members jump the queue and get first refusal on open seats — no more waiting through three songs.",
  },
  {
    icon: "crown",
    title: "The gold lounge",
    text: "A quieter, warmer set of rooms for members who want the good conversations without the noise.",
  },
  {
    icon: "activity",
    title: "Room analytics",
    text: "See who is showing up, which nights pop, and how gifts move through your room over seven days.",
  },
  {
    icon: "shield",
    title: "Verified hosting",
    text: "VIP hosts get a verified badge and a gold-accented room that signals this is a place worth staying in.",
  },
  {
    icon: "sparkles",
    title: "VIP missions",
    text: "Bigger rewards, exclusive challenges and a streak that actually pays you back.",
  },
  {
    icon: "heart",
    title: "Frames & charms",
    text: "Show up with a gold or diamond frame, equip a charm and let the room know who just walked in.",
  },
];

const FAQ = [
  {
    q: "What happens to my credits when I upgrade?",
    a: "Upgrades are paid from your credit balance, so top up first if you are short. You keep everything you already own — charms, frames and reputation stay yours.",
  },
  {
    q: "Can I upgrade from VIP to Premium later?",
    a: "Yes. Premium is a separate step up and costs 5,000 credits. The upgrade replaces your VIP tier and keeps your reputation and inventory.",
  },
  {
    q: "Do VIP rooms disappear if I downgrade?",
    a: "You keep read access to public rooms, but VIP-only rooms and the lounge lock again. Your messages and gifts stay in the room history.",
  },
  {
    q: "Is this a real payment?",
    a: "This is a demo build. Credits are seeded and topped up instantly — no card is charged and no real subscription is created.",
  },
];

const VOICES = [
  {
    quote: "The priority mic changed my whole night. I get on stage in seconds and the room already knows my name.",
    name: "Luna",
    tier: "premium" as VipTier,
    role: "Late-night host",
  },
  {
    quote: "I upgraded for the analytics, stayed for the lounge. Knowing which nights pop made my room actually grow.",
    name: "Omar",
    tier: "vip" as VipTier,
    role: "Majlis host",
  },
  {
    quote: "The gold crown is silly and I love it. People treat you differently when you show up with a frame.",
    name: "Sara",
    tier: "vip" as VipTier,
    role: "Music room regular",
  },
];

export default function Vip() {
  const { user, token, setAuth } = useAuth();
  const { show } = useToast();
  const [busy, setBusy] = useState<string>("");
  const [rooms, setRooms] = useState<Channel[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    request<Channel[]>("channel list")
      .then((list) => setRooms(list.filter((c) => c.isVipOnly)))
      .catch(() => {});
  }, [user?.vipTier]);

  const current = user?.vipTier ?? "free";
  const rank: Record<VipTier, number> = { free: 0, vip: 1, premium: 2 };

  async function upgrade(tier: VipTier) {
    if (!user) return;
    if (rank[tier] <= rank[current]) return;
    setBusy(tier);
    try {
      const res = await request<{ user: any; cost: number }>("user upgrade vip", { tier });
      if (token) setAuth(token, res.user);
      show(`${tier === "premium" ? "Premium" : "VIP"} unlocked. Welcome to the good seats.`, "success");
    } catch (e: any) {
      show(e.message ?? "Could not upgrade", "error");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-amber-300/20 bg-[#0c0913]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_420px_at_10%_-10%,rgba(245,179,1,.28),transparent_60%),radial-gradient(700px_420px_at_88%_8%,rgba(255,77,157,.2),transparent_60%),radial-gradient(700px_420px_at_50%_120%,rgba(124,58,237,.22),transparent_60%)]" />
        <div className="cover-grid pointer-events-none absolute inset-0 opacity-[0.1]" />
        <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <span className="badge-vip">
              <Icon name="crown" className="h-3 w-3" />
              Membership
            </span>
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.02] tracking-tight text-white sm:text-5xl">
              The good seats
              <br />
              <span className="text-gradient-gold">are worth it.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300/80 sm:text-base">
              VIP gets you on stage first, into the gold lounge and behind the analytics. Premium turns the whole
              platform up — diamond frames, first seat at every stage and rooms with a gold door.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              {!user ? (
                <>
                  <Link to="/login" className="btn-vip">
                    <Icon name="crown" className="h-4 w-4" />
                    Log in to upgrade
                  </Link>
                  <Link to="/register" className="btn-ghost">
                    Create an account
                  </Link>
                </>
              ) : current === "premium" ? (
                <span className="badge-premium px-3 py-1.5">
                  <Icon name="crown" className="h-3.5 w-3.5" />
                  You are Premium — every perk is live
                </span>
              ) : (
                <>
                  <button
                    onClick={() => upgrade(current === "vip" ? "premium" : "vip")}
                    disabled={Boolean(busy)}
                    className="btn-vip"
                  >
                    <Icon name="crown" className="h-4 w-4" />
                    {busy
                      ? "Unlocking…"
                      : current === "vip"
                        ? "Upgrade to Premium · 5,000"
                        : "Unlock VIP · 1,000"}
                  </button>
                  <Link to="/store" className="btn-ghost">
                    <Icon name="coin" className="h-4 w-4" />
                    {formatCredits(user.credits)} credits
                  </Link>
                </>
              )}
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-semibold text-slate-400">
              <span className="flex items-center gap-1.5">
                <Icon name="check" className="h-3.5 w-3.5 text-emerald-300" />
                Cancel anytime
              </span>
              <span className="flex items-center gap-1.5">
                <Icon name="check" className="h-3.5 w-3.5 text-emerald-300" />
                Credits, not cards
              </span>
              <span className="flex items-center gap-1.5">
                <Icon name="check" className="h-3.5 w-3.5 text-emerald-300" />
                Perks apply instantly
              </span>
            </div>
          </div>

          <div className="relative hidden lg:block">
            <div className="absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-amber-300/25 via-fuchsia-500/10 to-violet-600/20 blur-2xl" />
            <div className="relative rounded-3xl border border-amber-300/25 bg-[#120d1d]/90 p-6 shadow-2xl backdrop-blur">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-300/30 bg-amber-400/15 text-amber-300">
                    <Icon name="crown" className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-display text-base font-semibold text-white">Gold membership card</p>
                    <p className="text-[11px] text-slate-500">Every room. First seat.</p>
                  </div>
                </div>
                <VipBadge tier={user?.vipTier ?? "vip"} />
              </div>
              <div className="mt-6 space-y-2.5">
                {["Priority mic queue", "VIP-only rooms", "7-day room analytics", "Gold crown & frame"].map((line) => (
                  <div key={line} className="flex items-center gap-2 text-xs font-medium text-slate-300">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
                      <Icon name="check" className="h-3 w-3" />
                    </span>
                    {line}
                  </div>
                ))}
              </div>
              <div className="mt-6 rounded-2xl border border-white/10 bg-black/25 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300/80">Member since</p>
                <p className="mt-1 font-display text-lg font-semibold text-white">
                  {user?.createdAt
                    ? new Date(user.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })
                    : "Today"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {user ? `${formatCredits(user.credits)} credits available` : "Log in to see your card"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <PageHeader
          eyebrow="Compare"
          title="Pick the seat that fits"
          subtitle="Start free forever. Upgrade when you want the front row — your reputation and inventory come with you."
        />
        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {TIERS.map((tier) => {
            const active = current === tier.id;
            const owned = rank[current] > rank[tier.id];
            const isCurrentOrLower = rank[current] >= rank[tier.id];
            return (
              <div
                key={tier.id}
                className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br p-5 sm:p-6 ${tier.accent} ${
                  active ? `${tier.ring} shadow-2xl` : "border-white/[0.08]"
                }`}
              >
                {tier.id === "vip" && (
                  <span className="absolute right-4 top-4 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200">
                    Most popular
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <Icon
                    name={tier.id === "free" ? "users" : "crown"}
                    className={`h-5 w-5 ${tier.id === "free" ? "text-slate-300" : tier.id === "vip" ? "text-amber-300" : "text-pink-300"}`}
                  />
                  <h3 className="font-display text-xl font-semibold text-white">{tier.name}</h3>
                </div>
                <p className="mt-1 text-xs text-slate-400">{tier.tagline}</p>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-bold text-white">
                    {tier.price === 0 ? "Free" : tier.price.toLocaleString()}
                  </span>
                  {tier.price > 0 && <span className="text-xs font-medium text-slate-500">credits / month</span>}
                </div>

                <div className="mt-5 space-y-2">
                  {tier.perks.map((perk) => (
                    <div key={perk} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300">
                      <Icon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                      {perk}
                    </div>
                  ))}
                </div>

                <div className="mt-6">
                  {active ? (
                    <span className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white">
                      <Icon name="check" className="h-4 w-4 text-emerald-300" />
                      Your current plan
                    </span>
                  ) : owned ? (
                    <span className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm font-semibold text-slate-400">
                      Included in your plan
                    </span>
                  ) : !user ? (
                    <Link to="/login" className={`${tier.button} w-full`}>
                      Log in to choose
                    </Link>
                  ) : (
                    <button
                      onClick={() => upgrade(tier.id)}
                      disabled={Boolean(busy) || isCurrentOrLower}
                      className={`${tier.button} w-full`}
                    >
                      {busy === tier.id
                        ? "Unlocking…"
                        : `Upgrade · ${tier.price.toLocaleString()} credits`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <PageHeader eyebrow="Perks" title="What membership actually changes" />
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PERKS.map((p) => (
            <div key={p.title} className="panel panel-hover p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-300/20 bg-amber-400/10 text-amber-300">
                <Icon name={p.icon} className="h-4 w-4" />
              </span>
              <h3 className="mt-3 font-display text-base font-semibold text-white">{p.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      {rooms.length > 0 && (
        <section>
          <div className="flex items-end justify-between gap-3">
            <PageHeader eyebrow="Gold rooms" title="Rooms behind the gold door" />
            <Link to="/discover" className="text-xs font-semibold text-amber-200 hover:text-amber-100">
              See all rooms
            </Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.slice(0, 3).map((c) => (
              <ChannelCard key={c.id} channel={c} />
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-4 lg:grid-cols-3">
        {VOICES.map((v) => (
          <div key={v.name} className="panel p-5">
            <div className="flex items-center gap-1 text-amber-300">
              {[0, 1, 2, 3, 4].map((i) => (
                <Icon key={i} name="star" className="h-3.5 w-3.5" />
              ))}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">“{v.quote}”</p>
            <div className="mt-4 flex items-center gap-2.5">
              <Avatar name={v.name} size="sm" frame={v.tier === "premium" ? "diamond" : "gold"} />
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  {v.name}
                  <VipBadge tier={v.tier} showLabel={false} />
                </p>
                <p className="text-[10px] text-slate-500">{v.role}</p>
              </div>
            </div>
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div>
          <PageHeader eyebrow="Questions" title="Before you upgrade" />
          <div className="mt-4 space-y-2">
            {FAQ.map((item, i) => {
              const open = openFaq === i;
              return (
                <div key={item.q} className="panel overflow-hidden">
                  <button
                    onClick={() => setOpenFaq(open ? null : i)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                  >
                    <span className="text-sm font-semibold text-white">{item.q}</span>
                    <Icon
                      name="chevronDown"
                      className={`h-4 w-4 shrink-0 text-slate-500 transition ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                  {open && <p className="border-t border-white/[0.06] px-4 py-3 text-xs leading-relaxed text-slate-400">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-violet-600/25 via-fuchsia-600/10 to-amber-400/10 p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-amber-300/20 blur-3xl" />
          <h3 className="relative font-display text-xl font-semibold text-white">Not ready for a tier?</h3>
          <p className="relative mt-2 max-w-md text-sm leading-relaxed text-slate-300/80">
            Top up credits instead. Send gifts, unlock cosmetics and buy your way into the lounge one charm at a time.
          </p>
          <div className="relative mt-5 flex flex-wrap gap-2">
            <Link to="/store" className="btn-primary">
              <Icon name="coin" className="h-4 w-4" />
              Top up credits
            </Link>
            <Link to="/missions" className="btn-ghost">
              <Icon name="sparkles" className="h-4 w-4" />
              Earn them instead
            </Link>
          </div>
          <div className="relative mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
            {[
              { label: "Credits", value: formatCredits(user?.credits ?? 0) },
              { label: "Tier", value: current === "free" ? "Member" : current === "vip" ? "VIP" : "Premium" },
              { label: "Rep", value: (user?.reputationPoints ?? 0).toLocaleString() },
            ].map((s) => (
              <div key={s.label}>
                <p className="font-display text-lg font-semibold text-white">{s.value}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
