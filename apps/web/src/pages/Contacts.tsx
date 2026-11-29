import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import GiftPicker from "../components/GiftPicker";
import Icon from "../components/Icon";
import PageHeader from "../components/PageHeader";
import Spinner from "../components/Spinner";
import { VipBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { formatNumber, timeAgo } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import type { User } from "../lib/types";

type ContactUser = User & { online?: boolean; since?: string };

export default function Contacts() {
  const { user } = useAuth();
  const { show } = useToast();
  const [contacts, setContacts] = useState<ContactUser[]>([]);
  const [suggestions, setSuggestions] = useState<ContactUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  const [giftTo, setGiftTo] = useState<ContactUser | null>(null);

  function load() {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      request<ContactUser[]>("contact list"),
      request<ContactUser[]>("contact suggestions").catch(() => []),
    ])
      .then(([list, suggestions]) => {
        setContacts(list);
        setSuggestions(suggestions);
      })
      .catch((e) => show(e.message ?? "Could not load contacts", "error"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) => c.nickname.toLowerCase().includes(q));
  }, [contacts, query]);

  const online = contacts.filter((c) => c.online);

  async function add(userId: string) {
    setBusy(userId);
    try {
      await request("contact add", { userId });
      const added = suggestions.find((s) => s.id === userId);
      if (added) {
        setContacts((prev) => [{ ...added, since: new Date().toISOString() }, ...prev]);
        setSuggestions((prev) => prev.filter((s) => s.id !== userId));
      }
      show(`${added?.nickname ?? "They"} added to contacts.`, "success");
    } catch (e: any) {
      show(e.message ?? "Could not add contact", "error");
    } finally {
      setBusy("");
    }
  }

  async function remove(contact: ContactUser) {
    setBusy(contact.id);
    try {
      await request("contact delete", { userId: contact.id });
      setContacts((prev) => prev.filter((c) => c.id !== contact.id));
      setSuggestions((prev) => [contact, ...prev].slice(0, 8));
      show(`${contact.nickname} removed from contacts.`, "success");
    } catch (e: any) {
      show(e.message ?? "Could not remove contact", "error");
    } finally {
      setBusy("");
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-16">
        <EmptyState
          icon="users"
          title="Your pack starts with a contact"
          description="Sign in to keep the people you meet in one place — and see when they are online."
          action={
            <Link to="/login" className="btn-primary btn-sm">
              Log in
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Your people"
        title="Contacts"
        subtitle="The short list. Follow the hosts, add the regulars, and keep the good conversations one tap away."
        actions={
          <>
            <Link to="/discover" className="btn-ghost btn-sm">
              <Icon name="compass" className="h-3.5 w-3.5" />
              Find people
            </Link>
            <Link to="/stars" className="btn-primary btn-sm">
              <Icon name="gift" className="h-3.5 w-3.5" />
              Send a gift
            </Link>
          </>
        }
      />

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Contacts", value: String(contacts.length), icon: "users" as const, accent: "text-violet-300 bg-violet-500/10 border-violet-400/20" },
          { label: "Online now", value: String(online.length), icon: "wifi" as const, accent: "text-emerald-300 bg-emerald-500/10 border-emerald-400/20" },
          { label: "Suggestions", value: String(suggestions.length), icon: "sparkles" as const, accent: "text-amber-300 bg-amber-400/10 border-amber-400/20" },
        ].map((s) => (
          <div key={s.label} className="panel flex items-center gap-3 p-4">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl border ${s.accent}`}>
              <Icon name={s.icon} className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-xl font-semibold text-white">{s.value}</p>
              <p className="text-[11px] font-medium text-slate-500">{s.label}</p>
            </div>
          </div>
        ))}
      </section>

      {loading ? (
        <Spinner label="Opening your contacts…" />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-5">
            {online.length > 0 && (
              <section className="panel p-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    Online now
                  </h3>
                  <span className="text-[10px] font-semibold text-slate-500">{online.length} in the pack</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {online.map((c) => (
                    <Link
                      key={c.id}
                      to={`/u/${c.id}`}
                      className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/[0.07] py-1 pl-1 pr-3 transition hover:border-emerald-400/40"
                    >
                      <Avatar name={c.nickname} src={c.avatarUrl} frame={c.equippedFrame} size="sm" online />
                      <span className="text-xs font-semibold text-white">{c.nickname}</span>
                      <span className="text-[10px] text-emerald-300">LV {c.level}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section className="panel overflow-hidden">
              <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] px-4 py-3">
                <h3 className="font-display text-sm font-semibold text-white">All contacts</h3>
                <div className="relative ml-auto">
                  <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter contacts…"
                    className="h-8 w-44 rounded-lg border border-white/10 bg-white/[0.03] pl-8 pr-2 text-[11px] text-slate-200 placeholder:text-slate-600 focus:border-violet-400/40 focus:outline-none sm:w-56"
                  />
                </div>
              </div>

              {filtered.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon="users"
                    compact
                    title={contacts.length === 0 ? "No contacts yet" : "No one matches that filter"}
                    description={
                      contacts.length === 0
                        ? "Add people from a room, their profile or the suggestions on the right."
                        : "Try a shorter search, or add someone new from the suggestions."
                    }
                  />
                </div>
              ) : (
                <div className="divide-y divide-white/[0.04]">
                  {filtered.map((c) => (
                    <div key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                      <Link to={`/u/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar name={c.nickname} src={c.avatarUrl} frame={c.equippedFrame} size="md" online={c.online} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-white">
                            {c.nickname}
                            <VipBadge tier={c.vipTier} showLabel={false} />
                          </p>
                          <p className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500">
                            <span>LV {c.level}</span>
                            <span>·</span>
                            <span>{formatNumber(c.reputationPoints)} rep</span>
                            {c.since && (
                              <>
                                <span>·</span>
                                <span>added {timeAgo(c.since)}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </Link>
                      <div className="flex items-center gap-1">
                        <button onClick={() => setGiftTo(c)} className="icon-btn-sm text-fuchsia-300" title="Send gift">
                          <Icon name="gift" className="h-4 w-4" />
                        </button>
                        <Link to={`/u/${c.id}`} className="icon-btn-sm" title="Open profile">
                          <Icon name="user" className="h-4 w-4" />
                        </Link>
                        <button
                          onClick={() => remove(c)}
                          disabled={busy === c.id}
                          className="icon-btn-sm text-rose-300/80 hover:text-rose-200"
                          title="Remove contact"
                        >
                          <Icon name="trash" className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-4 self-start xl:sticky xl:top-24">
            <div className="panel p-4">
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <Icon name="sparkles" className="h-4 w-4 text-amber-300" />
                People you may know
              </h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                The most active members you have not added yet.
              </p>
              <div className="mt-3 space-y-1">
                {suggestions.map((s) => (
                  <div key={s.id} className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5">
                    <Link to={`/u/${s.id}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                      <Avatar name={s.nickname} src={s.avatarUrl} frame={s.equippedFrame} size="sm" online={s.online} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 truncate text-xs font-semibold text-white">
                          {s.nickname}
                          <VipBadge tier={s.vipTier} showLabel={false} />
                        </span>
                        <span className="block text-[10px] text-slate-500">LV {s.level} · {formatNumber(s.reputationPoints)} rep</span>
                      </span>
                    </Link>
                    <button
                      onClick={() => add(s.id)}
                      disabled={busy === s.id}
                      className="btn-ghost btn-sm px-2 py-1 text-[10px]"
                    >
                      {busy === s.id ? "…" : "Add"}
                    </button>
                  </div>
                ))}
                {suggestions.length === 0 && (
                  <p className="py-3 text-center text-[11px] text-slate-500">You have added everyone active. Impressive.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <Icon name="message" className="h-4 w-4 text-violet-300" />
                Keep the thread warm
              </h3>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                Contacts get a nudge when they go live. Gifts land in their notifications and push them up the
                reputation board.
              </p>
              <Link to="/missions" className="btn-ghost btn-sm mt-3 w-full">
                <Icon name="sparkles" className="h-3.5 w-3.5" />
                Earn credits to gift
              </Link>
            </div>
          </aside>
        </div>
      )}

      <GiftPicker
        open={Boolean(giftTo)}
        onClose={() => setGiftTo(null)}
        recipients={
          giftTo
            ? [{ id: giftTo.id, nickname: giftTo.nickname, vipTier: giftTo.vipTier, level: giftTo.level, equippedFrame: giftTo.equippedFrame }]
            : []
        }
      />
    </div>
  );
}
