import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ChannelCard from "../components/ChannelCard";
import CoverArt from "../components/CoverArt";
import Icon from "../components/Icon";
import PageHeader from "../components/PageHeader";
import { useToast } from "../components/Toast";
import { VipBadge } from "../components/Badge";
import { COVERS, COVER_KEYS } from "../lib/covers";
import { CATEGORIES } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import { isVip } from "../lib/types";
import type { Channel } from "../lib/types";

const RULES_PLACEHOLDER =
  "1. Respect the mic.\n2. No hate, no doxxing.\n3. Keep the chat in the room's language.\n4. Gifts are voluntary — never demand them.";

export default function CreateChannel() {
  const { user } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("music");
  const [language, setLanguage] = useState("en");
  const [cover, setCover] = useState("aurora");
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [rules, setRules] = useState("");
  const [isVipOnly, setIsVipOnly] = useState(false);
  const [vipLounge, setVipLounge] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const vip = isVip(user);
  const nameOk = name.trim().length >= 3;
  const canSubmit = Boolean(user) && nameOk && description.trim().length >= 4 && !saving;

  const preview: Channel = useMemo(
    () => ({
      id: "preview",
      name: name.trim() || "Your new room",
      description: description.trim() || "A room for the late-night crowd. Say what you host and who it is for.",
      ownerId: user?.id ?? "preview",
      owner: user ?? null,
      category,
      verificationTier: vip ? "verified" : "none",
      subscriptionTier: vip ? "premium" : "regular",
      isVipOnly,
      vipLounge,
      stageEnabled: true,
      broadcasterCount: 0,
      consumerCount: 0,
      memberCount: 1,
      cover,
      tags,
      language,
      pinnedMessage: null,
      rules,
      isMember: false,
      online: 0,
      lastMessage: null,
      createdAt: new Date().toISOString(),
    }),
    [name, description, category, cover, tags, language, rules, isVipOnly, vipLounge, user, vip],
  );

  function addTag() {
    const t = tagDraft.trim().replace(/^#/, "").slice(0, 18);
    if (!t || tags.includes(t) || tags.length >= 6) return;
    setTags((prev) => [...prev, t]);
    setTagDraft("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      show("Sign in to open a room", "info");
      navigate("/login");
      return;
    }
    if (!nameOk) {
      setError("Give the room a name of at least 3 characters.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const c = await request<Channel>("channel create", {
        name: name.trim(),
        description: description.trim(),
        category,
        language,
        cover,
        tags,
        rules,
        isVipOnly: vip && isVipOnly,
        vipLounge: vip && vipLounge,
      });
      window.dispatchEvent(new Event("rooms:refresh"));
      show(`"${c.name}" is live. Take the host seat.`, "success");
      navigate(`/g/${c.id}`);
    } catch (e: any) {
      setError(e.message ?? "Could not create the room");
      setSaving(false);
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-violet-300">
          <Icon name="mic" className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-xl font-semibold text-white">The stage needs a host</h1>
        <p className="mt-1 text-sm text-slate-400">
          Sign in to open a room, take the host seat and invite your pack.
        </p>
        <div className="mt-4 flex justify-center gap-2">
          <Link to="/login" className="btn-primary btn-sm">
            Log in
          </Link>
          <Link to="/register" className="btn-ghost btn-sm">
            Create account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Open a room"
        title="Create a room"
        subtitle="A name, a cover and a reason to gather. You get the host seat, the mic controls and the analytics."
        actions={
          <Link to="/discover" className="btn-ghost btn-sm">
            <Icon name="compass" className="h-3.5 w-3.5" />
            Browse rooms
          </Link>
        }
      />

      <form onSubmit={submit} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <section className="panel p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-500/20 text-[11px] font-bold text-violet-200">
                1
              </span>
              The basics
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className="label" htmlFor="room-name">
                  Room name
                </label>
                <input
                  id="room-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={40}
                  placeholder="Late Night Majlis"
                  className="input"
                />
                <div className="mt-1 flex items-center justify-between">
                  <p className={`text-[10px] ${name && !nameOk ? "text-rose-300" : "text-slate-600"}`}>
                    {name && !nameOk ? "At least 3 characters." : "This is what people see in discover."}
                  </p>
                  <p className="text-[10px] text-slate-600">{name.length}/40</p>
                </div>
              </div>

              <div>
                <label className="label" htmlFor="room-description">
                  Description
                </label>
                <textarea
                  id="room-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  maxLength={240}
                  placeholder="What happens here? Who is it for? When do you go live?"
                  className="input resize-none"
                />
                <p className="mt-1 text-right text-[10px] text-slate-600">{description.length}/240</p>
              </div>

              <div>
                <span className="label">Category</span>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.filter((c) => c.id !== "all").map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`chip ${category === c.id ? "chip-active" : ""}`}
                    >
                      <span>{c.icon}</span>
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="label">Language</span>
                <div className="flex gap-1.5">
                  {[
                    { id: "en", label: "English", flag: "EN" },
                    { id: "ar", label: "العربية", flag: "AR" },
                  ].map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setLanguage(l.id)}
                      className={`chip ${language === l.id ? "chip-active" : ""}`}
                    >
                      <span className="text-[9px] font-bold tracking-wider opacity-70">{l.flag}</span>
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="panel p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-500/20 text-[11px] font-bold text-violet-200">
                2
              </span>
              Cover & tags
            </h2>
            <div className="mt-4">
              <span className="label">Cover</span>
              <div className="grid grid-cols-5 gap-2">
                {COVER_KEYS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCover(key)}
                    className={`relative overflow-hidden rounded-xl border-2 transition ${
                      cover === key ? "border-white/70" : "border-transparent hover:border-white/25"
                    }`}
                    title={COVERS[key].label}
                  >
                    <CoverArt coverKey={key} className="h-14 w-full" grid={false}>
                      <span className="absolute inset-x-0 bottom-0 bg-black/40 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white/80">
                        {COVERS[key].label}
                      </span>
                    </CoverArt>
                    {cover === key && (
                      <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[#0b0814]">
                        <Icon name="check" className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label className="label" htmlFor="tag-input">
                Tags <span className="font-normal text-slate-600">(up to 6)</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="tag-input"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  maxLength={18}
                  placeholder="latenight, oud, chill"
                  className="input flex-1"
                  disabled={tags.length >= 6}
                />
                <button type="button" onClick={addTag} disabled={!tagDraft.trim() || tags.length >= 6} className="btn-ghost">
                  Add
                </button>
              </div>
              {tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTags((prev) => prev.filter((x) => x !== t))}
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-rose-400/30 hover:text-rose-200"
                    >
                      #{t}
                      <Icon name="x" className="h-2.5 w-2.5" />
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-1 text-[10px] text-slate-600">Tags help people find the room. Enter or comma adds one.</p>
            </div>
          </section>

          <section className="panel p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-500/20 text-[11px] font-bold text-violet-200">
                3
              </span>
              House rules
            </h2>
            <textarea
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              rows={4}
              maxLength={500}
              placeholder={RULES_PLACEHOLDER}
              className="input mt-3 resize-none"
            />
            <p className="mt-1 flex items-center justify-between text-[10px] text-slate-600">
              <span>Shown in the room's About tab. Keep it short.</span>
              <span>{rules.length}/500</span>
            </p>
          </section>

          <section className={`panel p-5 ${vip ? "border-amber-300/25" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/20 text-[11px] font-bold text-amber-200">
                  4
                </span>
                VIP controls
                <VipBadge tier={vip ? "vip" : "free"} />
              </h2>
              {!vip && (
                <Link to="/vip" className="btn-vip btn-sm">
                  <Icon name="crown" className="h-3.5 w-3.5" />
                  Unlock VIP
                </Link>
              )}
            </div>

            <div className="mt-4 space-y-2">
              {[
                {
                  id: "vipOnly",
                  title: "VIP-only room",
                  body: "Hidden from free members in discover. Only VIP and Premium can enter.",
                  checked: isVipOnly,
                  set: setIsVipOnly,
                },
                {
                  id: "lounge",
                  title: "VIP lounge",
                  body: "The room is public, but chat is restricted to VIP and Premium members.",
                  checked: vipLounge,
                  set: setVipLounge,
                },
              ].map((row) => (
                <label
                  key={row.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                    vip
                      ? row.checked
                        ? "border-amber-300/30 bg-amber-400/[0.07]"
                        : "border-white/[0.07] bg-white/[0.02] hover:border-white/15"
                      : "cursor-not-allowed border-white/[0.05] bg-white/[0.01] opacity-60"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={vip && row.checked}
                    disabled={!vip}
                    onChange={(e) => row.set(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/5 accent-amber-400"
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      {row.title}
                      {!vip && <Icon name="lock" className="h-3 w-3 text-slate-500" />}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">{row.body}</span>
                  </span>
                </label>
              ))}
            </div>
            {!vip && (
              <p className="mt-3 text-[10px] leading-relaxed text-slate-600">
                VIP rooms get a gold card in discover and their own filter. Members can still join public rooms.
              </p>
            )}
          </section>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200">
              <Icon name="alert" className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link to="/discover" className="btn-ghost">
              Cancel
            </Link>
            <button type="submit" disabled={!canSubmit} className="btn-primary">
              {saving ? "Opening the doors…" : "Create room & go live"}
              <Icon name="arrowRight" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <aside className="space-y-4 self-start xl:sticky xl:top-24">
          <div className="panel p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <Icon name="eye" className="h-4 w-4 text-violet-300" />
                Live preview
              </h3>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600">Discover card</span>
            </div>
            <div className="mt-3">
              <ChannelCard channel={preview} />
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-slate-600">
              The card updates as you type. Members see the cover, tags, language and whether the room is VIP-only.
            </p>
          </div>

          <div className="panel p-4">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="shield" className="h-4 w-4 text-emerald-300" />
              Host checklist
            </h3>
            <ul className="mt-2.5 space-y-2 text-[11px] leading-relaxed text-slate-400">
              {[
                { done: nameOk, text: "A name people can search for" },
                { done: description.trim().length >= 4, text: "One line on what happens here" },
                { done: tags.length > 0, text: "At least one tag for discover" },
                { done: rules.trim().length > 0, text: "House rules in the About tab" },
              ].map((row) => (
                <li key={row.text} className="flex items-start gap-2">
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      row.done
                        ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                        : "border-white/15 bg-white/[0.03] text-slate-600"
                    }`}
                  >
                    {row.done ? <Icon name="check" className="h-2.5 w-2.5" /> : <span className="h-1 w-1 rounded-full bg-current" />}
                  </span>
                  {row.text}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-violet-400/20 bg-gradient-to-br from-violet-600/25 via-fuchsia-600/10 to-transparent p-4">
            <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-fuchsia-500/20 blur-3xl" />
            <p className="relative text-sm font-semibold text-white">You get the host seat</p>
            <p className="relative mt-1 text-[11px] leading-relaxed text-slate-400">
              As owner you can mute, promote and remove speakers, pin a message, edit the room and see VIP analytics.
            </p>
            <Link to="/vip" className="btn-ghost btn-sm relative mt-3 w-full">
              <Icon name="crown" className="h-3.5 w-3.5" />
              See host perks
            </Link>
          </div>
        </aside>
      </form>
    </div>
  );
}
