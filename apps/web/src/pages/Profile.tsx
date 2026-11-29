import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import ChannelCard from "../components/ChannelCard";
import CoverArt from "../components/CoverArt";
import EmptyState from "../components/EmptyState";
import GiftPicker from "../components/GiftPicker";
import Icon, { type IconName } from "../components/Icon";
import Modal from "../components/Modal";
import Spinner, { PageSpinner } from "../components/Spinner";
import StatTile from "../components/StatTile";
import { RarityBadge, VipBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { formatCredits, formatNumber, nextLevelAt, timeAgo } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import type { Charm, InventoryItem, User, UserProfile } from "../lib/types";

const JOINED = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "Recently";

export default function Profile() {
  const { id } = useParams();
  const { user: me, token, setAuth } = useAuth();
  const { show } = useToast();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [charms, setCharms] = useState<Charm[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [giftOpen, setGiftOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editAvatar, setEditAvatar] = useState("");
  const [saving, setSaving] = useState(false);

  const targetId = id ?? me?.id ?? "";
  const isMe = Boolean(me && profile && me.id === profile.id);

  function load() {
    if (!targetId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    Promise.all([
      request<UserProfile>("user get by id", { id: targetId }),
      request<Charm[]>("gift catalog").catch(() => []),
      me && (targetId === me.id || !id)
        ? request<InventoryItem[]>("user inventory").catch(() => [])
        : Promise.resolve([]),
    ])
      .then(([p, catalog, inv]) => {
        setProfile(p);
        setCharms(catalog);
        setInventory(inv);
        setEditName(p.nickname);
        setEditBio(p.bio ?? "");
        setEditAvatar(p.avatarUrl ?? "");
      })
      .catch((e) => setError(e.message ?? "Could not load this profile"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId, token]);

  const charmMap = useMemo(() => new Map(charms.map((c) => [c.id, c])), [charms]);

  async function toggleFollow() {
    if (!profile || !me) {
      show("Sign in to follow people", "info");
      return;
    }
    setBusy("follow");
    try {
      const res = await request<{ isFollowing: boolean; followers: number }>(
        profile.isFollowing ? "follow delete" : "follow add",
        { userId: profile.id },
      );
      setProfile({
        ...profile,
        isFollowing: res.isFollowing,
        counts: { ...profile.counts, followers: res.followers },
      });
      show(res.isFollowing ? `Following ${profile.nickname}.` : `Unfollowed ${profile.nickname}.`, "success");
    } catch (e: any) {
      show(e.message ?? "Could not update follow", "error");
    } finally {
      setBusy("");
    }
  }

  async function toggleContact() {
    if (!profile || !me) {
      show("Sign in to add contacts", "info");
      return;
    }
    setBusy("contact");
    try {
      await request(profile.isContact ? "contact delete" : "contact add", { userId: profile.id });
      setProfile({ ...profile, isContact: !profile.isContact });
      show(profile.isContact ? "Removed from contacts." : "Added to contacts.", "success");
    } catch (e: any) {
      show(e.message ?? "Could not update contacts", "error");
    } finally {
      setBusy("");
    }
  }

  async function saveProfile() {
    if (!profile) return;
    setSaving(true);
    try {
      const updated = await request<User>("user update", {
        nickname: editName.trim(),
        bio: editBio,
        avatarUrl: editAvatar.trim(),
      });
      if (token) setAuth(token, updated);
      setProfile({ ...profile, ...updated });
      setEditOpen(false);
      show("Profile updated.", "success");
    } catch (e: any) {
      show(e.message ?? "Could not save your profile", "error");
    } finally {
      setSaving(false);
    }
  }

  async function equip(item: InventoryItem) {
    setBusy(item.itemId);
    try {
      const res = await request<{ user: User; items: InventoryItem[] }>("user equip item", { itemId: item.itemId });
      if (token) setAuth(token, res.user);
      setInventory(res.items);
      setProfile((p) =>
        p ? { ...p, equippedCharm: res.user.equippedCharm, equippedFrame: res.user.equippedFrame } : p,
      );
      show(`${item.name} equipped.`, "success");
    } catch (e: any) {
      show(e.message ?? "Could not equip", "error");
    } finally {
      setBusy("");
    }
  }

  async function share() {
    if (!profile) return;
    const url = `${window.location.origin}/u/${profile.id}`;
    try {
      await navigator.clipboard.writeText(url);
      show("Profile link copied.", "success");
    } catch {
      show(url, "info");
    }
  }

  if (!me && !id) {
    return (
      <div className="mx-auto max-w-md py-16">
        <EmptyState
          icon="user"
          title="Your profile lives behind the door"
          description="Sign in to see your reputation, collection and the rooms you belong to."
          action={
            <div className="flex gap-2">
              <Link to="/login" className="btn-primary btn-sm">
                Log in
              </Link>
              <Link to="/register" className="btn-ghost btn-sm">
                Create account
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  if (loading && !profile) return <PageSpinner />;

  if (error || !profile) {
    return (
      <EmptyState
        icon="alert"
        title="This profile is out of reach"
        description={error || "The account may have been removed."}
        action={
          <Link to="/discover" className="btn-primary btn-sm">
            Back to discover
          </Link>
        }
      />
    );
  }

  const levelFloor = (profile.level - 1) * 1000;
  const levelCeil = nextLevelAt(profile.reputationPoints);
  const levelPct = Math.min(100, Math.round(((profile.reputationPoints - levelFloor) / Math.max(1, levelCeil - levelFloor)) * 100));
  const equippedIds = new Set(inventory.filter((i) => i.equipped).map((i) => i.itemId));

  return (
    <div className="space-y-6">
      <section className="panel relative overflow-hidden">
        <CoverArt coverKey="aurora" className="h-40 sm:h-52" />
        <div className="relative -mt-14 px-5 pb-5 sm:px-7">
          <div className="flex flex-wrap items-end gap-4">
            <div className="relative">
              <Avatar
                name={profile.nickname}
                src={profile.avatarUrl}
                frame={profile.equippedFrame}
                size="2xl"
                online={profile.online}
                className="ring-4 ring-[#0b0914]"
              />
              {profile.equippedCharm && (
                <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#141022] text-base shadow-lg">
                  {charmMap.get(profile.equippedCharm)?.emoji ?? "✨"}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {profile.nickname}
                </h1>
                <VipBadge tier={profile.vipTier} />
                <span className="badge-level">LV {profile.level}</span>
                {profile.online && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                    Online
                  </span>
                )}
              </div>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-400">
                {profile.bio || (isMe ? "Add a bio so the room knows who just walked in." : "No bio yet — the voice does the talking.")}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Icon name="calendar" className="h-3.5 w-3.5" />
                  Joined {JOINED(profile.createdAt)}
                </span>
                {profile.email && (
                  <span className="flex items-center gap-1.5">
                    <Icon name="globe" className="h-3.5 w-3.5" />
                    {profile.email}
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <Icon name="star" className="h-3.5 w-3.5 text-amber-300" />
                  {formatNumber(profile.reputationPoints)} reputation
                </span>
              </div>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 pb-1 sm:w-auto">
              {isMe ? (
                <>
                  <button onClick={() => setEditOpen(true)} className="btn-primary btn-sm">
                    <Icon name="edit" className="h-3.5 w-3.5" />
                    Edit profile
                  </button>
                  <Link to="/store" className="btn-ghost btn-sm">
                    <Icon name="store" className="h-3.5 w-3.5" />
                    Store
                  </Link>
                </>
              ) : (
                <>
                  <button
                    onClick={toggleFollow}
                    disabled={Boolean(busy)}
                    className={profile.isFollowing ? "btn-ghost btn-sm" : "btn-primary btn-sm"}
                  >
                    <Icon name={profile.isFollowing ? "check" : "plus"} className="h-3.5 w-3.5" />
                    {profile.isFollowing ? "Following" : "Follow"}
                  </button>
                  <button onClick={toggleContact} disabled={Boolean(busy)} className="btn-ghost btn-sm">
                    <Icon name={profile.isContact ? "check" : "users"} className="h-3.5 w-3.5" />
                    {profile.isContact ? "In contacts" : "Add contact"}
                  </button>
                  <button onClick={() => setGiftOpen(true)} className="btn-vip btn-sm">
                    <Icon name="gift" className="h-3.5 w-3.5" />
                    Send gift
                  </button>
                </>
              )}
              <button onClick={share} className="icon-btn h-9 w-9" title="Copy profile link">
                <Icon name="share" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon="users" label="Followers" value={formatNumber(profile.counts.followers)} hint="people listening" />
        <StatTile icon="user" label="Following" value={formatNumber(profile.counts.following)} accent="sky" />
        <StatTile icon="gift" label="Gifts received" value={formatNumber(profile.counts.giftsReceived)} accent="rose" />
        <StatTile icon="message" label="Messages sent" value={formatNumber(profile.counts.messages)} accent="emerald" />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">Rooms {isMe ? "you host" : `${profile.nickname} hosts`}</h2>
              {profile.ownedChannels.length > 0 && (
                <Link to="/discover" className="text-[11px] font-semibold text-violet-300 hover:text-violet-200">
                  Discover more
                </Link>
              )}
            </div>
            {profile.ownedChannels.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  icon="mic"
                  compact
                  title={isMe ? "You have not opened a room yet" : "No rooms hosted yet"}
                  description={isMe ? "A room is the fastest way to build a following. Pick a name and go live." : "They may be a regular in someone else's room."}
                  action={
                    isMe ? (
                      <Link to="/create" className="btn-primary btn-sm">
                        <Icon name="plus" className="h-3.5 w-3.5" />
                        Create a room
                      </Link>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {profile.ownedChannels.map((c) => (
                  <ChannelCard key={c.id} channel={c} />
                ))}
              </div>
            )}
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">Recent gifts</h2>
              <Link to="/stars" className="text-[11px] font-semibold text-violet-300 hover:text-violet-200">
                StarGifts
              </Link>
            </div>
            {profile.recentGifts.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-6 text-center text-xs text-slate-500">
                No gifts yet. A small rose goes a long way.
              </p>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {profile.recentGifts.map((g) => {
                  const charm = charmMap.get(g.charmId);
                  return (
                    <div key={g.id} className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-xl">
                        {charm?.emoji ?? "🎁"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-white">
                          {charm?.name ?? "Gift"} from {g.from.nickname}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-slate-500">
                          {g.channelName ? `in ${g.channelName}` : "direct"} · {timeAgo(g.createdAt)}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] font-bold text-amber-200">{formatCredits(g.amount)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {isMe && (
            <section className="panel p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-white">Your collection</h2>
                <Link to="/store" className="text-[11px] font-semibold text-violet-300 hover:text-violet-200">
                  Open store
                </Link>
              </div>
              {inventory.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-6 text-center text-xs text-slate-500">
                  Nothing owned yet. Buy a frame or win a charm — it shows up here.
                </p>
              ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {inventory.slice(0, 8).map((item) => {
                    const equipped = equippedIds.has(item.itemId);
                    return (
                      <div key={item.id} className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${equipped ? "border-emerald-400/25 bg-emerald-500/[0.06]" : "border-white/[0.07] bg-white/[0.02]"}`}>
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-lg">
                          {item.icon || "✨"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-white">{item.name}</p>
                          <p className="text-[10px] capitalize text-slate-500">{item.kind}</p>
                        </div>
                        {equipped ? (
                          <span className="badge-verified">On</span>
                        ) : (
                          <button
                            onClick={() => equip(item)}
                            disabled={Boolean(busy)}
                            className="btn-ghost btn-sm px-2 py-1 text-[10px]"
                          >
                            {busy === item.itemId ? "…" : "Equip"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-4 self-start xl:sticky xl:top-24">
          <div className="panel p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-white">Level {profile.level}</h3>
              <span className="text-[10px] font-semibold text-slate-500">{formatNumber(levelCeil - profile.reputationPoints)} to next</span>
            </div>
            <div className="progress mt-3">
              <span style={{ width: `${levelPct}%` }} />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              {formatNumber(profile.reputationPoints)} reputation · next level at {formatNumber(levelCeil)}. Reputation
              comes from missions, gifts and time on stage.
            </p>
            <div className="mt-3 flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2">
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                <Icon name="coin" className="h-3.5 w-3.5 text-amber-300" />
                {isMe ? "Credits" : "Tier"}
              </span>
              <span className="text-xs font-bold text-white">
                {isMe ? formatCredits(profile.credits) : profile.vipTier === "premium" ? "Premium" : profile.vipTier === "vip" ? "VIP" : "Member"}
              </span>
            </div>
            {isMe && (
              <Link to="/vip" className="btn-vip btn-sm mt-2 w-full">
                <Icon name="crown" className="h-3.5 w-3.5" />
                {profile.vipTier === "premium" ? "View your perks" : profile.vipTier === "vip" ? "Go Premium" : "Unlock VIP"}
              </Link>
            )}
          </div>

          <div className="panel p-5">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="sparkles" className="h-4 w-4 text-fuchsia-300" />
              On display
            </h3>
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Frame</span>
                <span className="font-semibold text-white">
                  {profile.equippedFrame === "gold" ? "Gold" : profile.equippedFrame === "diamond" ? "Diamond" : "None"}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Charm</span>
                <span className="font-semibold text-white">
                  {profile.equippedCharm ? charmMap.get(profile.equippedCharm)?.name ?? "Equipped" : "None"}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Rooms hosted</span>
                <span className="font-semibold text-white">{profile.counts.ownedChannels}</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Memberships</span>
                <span className="font-semibold text-white">{profile.counts.memberships}</span>
              </div>
            </div>
            <Link to="/charms" className="btn-ghost btn-sm mt-3 w-full">
              <Icon name="gift" className="h-3.5 w-3.5" />
              Charms & frames
            </Link>
          </div>

          {!isMe && me && (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
              <p className="text-[11px] leading-relaxed text-slate-400">
                {profile.isFollowing
                  ? `You follow ${profile.nickname}. Their rooms show up first in your discover feed.`
                  : `Follow ${profile.nickname} to catch their next room and get a nudge when they go live.`}
              </p>
              <div className="mt-3 flex gap-2">
                <button onClick={toggleFollow} className={profile.isFollowing ? "btn-ghost btn-sm flex-1" : "btn-primary btn-sm flex-1"}>
                  {profile.isFollowing ? "Unfollow" : "Follow"}
                </button>
                <Link to="/contacts" className="btn-ghost btn-sm">
                  Contacts
                </Link>
              </div>
            </div>
          )}
        </aside>
      </div>

      <GiftPicker
        open={giftOpen}
        onClose={() => setGiftOpen(false)}
        recipients={[
          {
            id: profile.id,
            nickname: profile.nickname,
            vipTier: profile.vipTier,
            level: profile.level,
            equippedFrame: profile.equippedFrame,
          },
        ]}
        onSent={() => {
          setProfile((p) => (p ? { ...p, counts: { ...p.counts, giftsReceived: p.counts.giftsReceived + 1 } } : p));
        }}
      />

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit profile"
        description="This is what the room sees when you take the mic."
        footer={
          <>
            <button onClick={() => setEditOpen(false)} className="btn-ghost">
              Cancel
            </button>
            <button onClick={saveProfile} disabled={saving} className="btn-primary">
              {saving ? "Saving…" : "Save changes"}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={editName || profile.nickname} src={editAvatar} frame={profile.equippedFrame} size="xl" />
            <div className="min-w-0 flex-1">
              <label className="label" htmlFor="avatar-url">
                Avatar URL
              </label>
              <input
                id="avatar-url"
                value={editAvatar}
                onChange={(e) => setEditAvatar(e.target.value)}
                placeholder="https://… (optional)"
                className="input"
              />
              <p className="mt-1 text-[10px] text-slate-600">Leave empty to use your initials and gradient.</p>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="display-name">
              Display name
            </label>
            <input
              id="display-name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={24}
              className="input"
            />
            <p className="mt-1 text-right text-[10px] text-slate-600">{editName.length}/24</p>
          </div>

          <div>
            <label className="label" htmlFor="bio">
              Bio
            </label>
            <textarea
              id="bio"
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              rows={3}
              maxLength={240}
              placeholder="What do you host? What do you talk about?"
              className="input resize-none"
            />
            <p className="mt-1 text-right text-[10px] text-slate-600">{editBio.length}/240</p>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <p className="flex items-center gap-2 text-[11px] font-semibold text-slate-300">
              <Icon name="sparkles" className="h-3.5 w-3.5 text-fuchsia-300" />
              Preview
            </p>
            <div className="mt-2 flex items-center gap-2.5">
              <Avatar name={editName || profile.nickname} src={editAvatar} frame={profile.equippedFrame} size="md" />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-white">
                  {editName || profile.nickname}
                  <VipBadge tier={profile.vipTier} showLabel={false} />
                </p>
                <p className="line-clamp-1 text-[11px] text-slate-500">{editBio || "No bio yet."}</p>
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
