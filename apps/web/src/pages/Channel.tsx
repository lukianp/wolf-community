import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import ChannelCard from "../components/ChannelCard";
import CoverArt from "../components/CoverArt";
import EmptyState from "../components/EmptyState";
import GiftPicker, { type GiftRecipient } from "../components/GiftPicker";
import Icon from "../components/Icon";
import Modal from "../components/Modal";
import Spinner, { PageSpinner } from "../components/Spinner";
import StatTile from "../components/StatTile";
import { LiveBadge, RoleBadge, VipBadge, VerifiedBadge } from "../components/Badge";
import { useToast } from "../components/Toast";
import { COVER_KEYS, cover } from "../lib/covers";
import { CATEGORIES, categoryMeta, formatCredits, formatNumber, timeAgo } from "../lib/format";
import { emit, on, request } from "../socket";
import { useAuth } from "../store";
import {
  isVip,
  type Channel,
  type ChannelKpis,
  type ChannelMember,
  type Gift,
  type Message,
  type StageSeat,
  type StageState,
} from "../lib/types";

type BoardRow = {
  userId: string;
  nickname: string;
  vipTier: string;
  level: number;
  credits: number;
  count: number;
};

type GiftBoard = { topGifters: BoardRow[]; topReceivers: BoardRow[]; totalCredits: number };

const REACTION_EMOJIS = ["❤️", "🔥", "😂", "👏", "🎉", "😮", "💯", "🌹"];
const CHAT_EMOJIS = ["😀", "😂", "❤️", "🔥", "👏", "🎉", "🌹", "💯"];

function clock(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function SeatCard({
  seat,
  speaking,
  isHost,
  onRemove,
}: {
  seat: StageSeat | null;
  speaking: boolean;
  isHost: boolean;
  onRemove?: () => void;
}) {
  if (!seat) {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <div className="seat-orb seat-empty">
          <Icon name="mic" className="h-5 w-5" />
        </div>
        <p className="text-[11px] font-medium text-slate-600">Open mic</p>
        <span className="h-4" />
      </div>
    );
  }
  const host = seat.index === 0;
  return (
    <div className="group flex flex-col items-center gap-1.5">
      <div
        className={`seat-orb ${speaking ? "seat-orb-speaker seat-orb-speaking" : ""} ${host ? "seat-orb-host" : ""} ${
          seat.muted ? "seat-orb-muted" : ""
        }`}
      >
        <Avatar name={seat.nickname} frame={seat.equippedFrame} size="lg" />
        {host && (
          <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-sm" title="Host">
            👑
          </span>
        )}
        {seat.muted && (
          <span className="absolute -bottom-1 right-0 flex h-5 w-5 items-center justify-center rounded-full border border-rose-400/40 bg-[#1b0d14] text-rose-300">
            <Icon name="micOff" className="h-3 w-3" />
          </span>
        )}
        {seat.handRaised && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-amber-300/40 bg-[#1b1508] text-[10px]">
            ✋
          </span>
        )}
        {isHost && !host && onRemove && (
          <button
            onClick={onRemove}
            className="absolute -right-2 -top-2 hidden h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-black/80 text-slate-300 transition hover:border-rose-400/50 hover:text-rose-300 group-hover:flex"
            title="Remove from stage"
          >
            <Icon name="x" className="h-3 w-3" />
          </button>
        )}
      </div>
      <div className="flex max-w-[92px] flex-col items-center">
        <p className="flex items-center gap-1 truncate text-[11px] font-semibold text-white">
          <span className="max-w-[72px] truncate">{seat.nickname}</span>
          {seat.vipTier !== "free" && <Icon name="crown" className="h-2.5 w-2.5 shrink-0 text-amber-300" />}
        </p>
        {speaking ? (
          <span className="eq mt-1 text-violet-300">
            <span />
            <span />
            <span />
            <span />
          </span>
        ) : (
          <span className="mt-1 text-[9px] font-medium uppercase tracking-wide text-slate-600">
            {seat.muted ? "muted" : host ? "host" : "speaker"}
          </span>
        )}
      </div>
    </div>
  );
}

export default function ChannelPage() {
  const { id } = useParams();
  const channelId = id ?? "";
  const { user, token, setAuth } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();

  const [channel, setChannel] = useState<Channel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [stage, setStage] = useState<StageState | null>(null);
  const [members, setMembers] = useState<ChannelMember[]>([]);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [giftBoard, setGiftBoard] = useState<GiftBoard | null>(null);
  const [allChannels, setAllChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"chat" | "people" | "gifts" | "about">("chat");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [joining, setJoining] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [reactions, setReactions] = useState<{ id: string; emoji: string; nickname: string; left: number }[]>([]);
  const [giftBurst, setGiftBurst] = useState<Gift | null>(null);
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftTarget, setGiftTarget] = useState<string | undefined>(undefined);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [kpis, setKpis] = useState<ChannelKpis | null>(null);
  const [kpisLoading, setKpisLoading] = useState(false);
  const [kpisError, setKpisError] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeSeat, setActiveSeat] = useState(-1);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    description: "",
    category: "talkshow",
    cover: "aurora",
    pinnedMessage: "",
    rules: "",
    tags: "",
  });

  const chatRef = useRef<HTMLDivElement>(null);
  const reactionCounter = useRef(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setChannel(null);
    setMessages([]);
    setStage(null);
    setMembers([]);
    setGifts([]);
    setKpis(null);
    setKpisError("");
    emit("join room", channelId);

    Promise.all([
      request<Channel>("channel get", { id: channelId }),
      request<Message[]>("message list", { channelId, limit: 100 }),
      request<StageState>("stage get", { channelId }),
      request<ChannelMember[]>("channel members", { id: channelId }),
      request<Gift[]>("gift recent", { channelId }),
      request<GiftBoard>("gift leaderboard", { channelId }),
      request<Channel[]>("channel list"),
    ])
      .then(([c, m, s, mem, g, board, list]) => {
        if (!alive) return;
        setChannel(c);
        setMessages(m);
        setStage(s);
        setMembers(mem);
        setGifts(g);
        setGiftBoard(board);
        setAllChannels(list);
        setEditForm({
          description: c.description,
          category: c.category,
          cover: c.cover,
          pinnedMessage: c.pinnedMessage ?? "",
          rules: c.rules,
          tags: c.tags.join(", "),
        });
      })
      .catch((e) => {
        if (alive) setError(e.message ?? "Could not load this room");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
      emit("leave room", channelId);
    };
  }, [channelId]);

  useEffect(() => {
    const offs = [
      on("message new", (m: Message) => {
        if (m.channelId !== channelId) return;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m].slice(-200)));
      }),
      on("stage state", (s: StageState) => {
        if (s.channelId === channelId) setStage(s);
      }),
      on("reaction new", (r: any) => {
        if (r.channelId !== channelId) return;
        const rid = `rx-${++reactionCounter.current}`;
        setReactions((prev) => [...prev.slice(-14), { id: rid, emoji: r.emoji, nickname: r.nickname, left: 6 + Math.random() * 84 }]);
        setTimeout(() => setReactions((prev) => prev.filter((x) => x.id !== rid)), 2700);
      }),
      on("gift new", (g: Gift) => {
        if (g.channelId && g.channelId !== channelId) return;
        setGifts((prev) => [g, ...prev].slice(0, 12));
        setGiftBurst(g);
        setTimeout(() => setGiftBurst((cur) => (cur?.id === g.id ? null : cur)), 3600);
      }),
      on("presence update", (p: any) => {
        if (p.channelId === channelId) setChannel((c) => (c ? { ...c, online: p.count } : c));
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [channelId]);

  useEffect(() => {
    if (!stage) return;
    const indexes = stage.seats.filter((s): s is StageSeat => Boolean(s) && !s!.muted).map((s) => s.index);
    if (indexes.length === 0) return;
    const timer = setInterval(() => {
      setActiveSeat(indexes[Math.floor(Math.random() * indexes.length)]);
    }, 2400);
    return () => clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (tab !== "chat") return;
    chatRef.current?.scrollTo?.({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, tab]);

  const mySeat = stage?.seats.find((s) => s?.userId === user?.id) ?? null;
  const queueEntry = stage?.queue.find((q) => q.userId === user?.id) ?? null;
  const isHost = Boolean(user && channel && channel.ownerId === user.id);
  const vipUser = isVip(user);
  const canChat = Boolean(user && channel?.isMember && (!channel?.vipLounge || vipUser));

  const recipients = useMemo<GiftRecipient[]>(() => {
    const map = new Map<string, GiftRecipient>();
    for (const m of members) {
      if (m.id === user?.id) continue;
      map.set(m.id, { id: m.id, nickname: m.nickname, vipTier: m.vipTier, level: m.level, equippedFrame: m.equippedFrame });
    }
    for (const s of stage?.seats ?? []) {
      if (s && s.userId !== user?.id) {
        map.set(s.userId, { id: s.userId, nickname: s.nickname, vipTier: s.vipTier, level: s.level, equippedFrame: s.equippedFrame });
      }
    }
    return [...map.values()];
  }, [members, stage, user?.id]);

  const related = useMemo(() => {
    if (!channel) return [];
    return allChannels
      .filter((c) => c.id !== channel.id && (c.category === channel.category || c.language === channel.language))
      .slice(0, 3);
  }, [allChannels, channel]);

  async function joinRoom() {
    if (!user) {
      navigate("/login");
      return;
    }
    setJoining(true);
    try {
      await request("channel join", { id: channelId });
      setChannel((c) => (c ? { ...c, isMember: true, memberCount: c.memberCount + 1 } : c));
      window.dispatchEvent(new Event("rooms:refresh"));
      show("You're in. Say hi in chat.", "success");
    } catch (e: any) {
      show(e.message ?? "Could not join", "error");
    } finally {
      setJoining(false);
    }
  }

  async function leaveRoom() {
    setJoining(true);
    try {
      await request("channel leave", { id: channelId });
      setChannel((c) => (c ? { ...c, isMember: false, memberCount: Math.max(0, c.memberCount - 1) } : c));
      window.dispatchEvent(new Event("rooms:refresh"));
      show("You left the room.", "info");
    } catch (e: any) {
      show(e.message ?? "Could not leave", "error");
    } finally {
      setJoining(false);
    }
  }

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    if (!user) {
      navigate("/login");
      return;
    }
    if (!channel?.isMember) {
      show("Join the room to chat", "info");
      return;
    }
    setSending(true);
    try {
      const msg = await request<Message>("message send", { channelId, body });
      setText("");
      setEmojiOpen(false);
      setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
    } catch (e: any) {
      show(e.message ?? "Message did not send", "error");
    } finally {
      setSending(false);
    }
  }

  async function toggleMic() {
    if (!user) {
      navigate("/login");
      return;
    }
    if (!channel?.isMember) {
      show("Join the room first", "info");
      return;
    }
    setMicBusy(true);
    try {
      if (mySeat) {
        const res = await request<StageState>("stage leave", { channelId });
        setStage(res);
        show("You left the mic.", "info");
      } else {
        const res = await request<StageState>("stage join", { channelId });
        setStage(res);
        if (res.seated) show("You're on stage. The room can hear you.", "success");
        else show(`You're #${res.queuePosition ?? 1} in the mic queue.`, "info");
      }
    } catch (e: any) {
      show(e.message ?? "The stage did not answer", "error");
    } finally {
      setMicBusy(false);
    }
  }

  async function toggleMute() {
    if (!mySeat) return;
    try {
      await request("stage mute", { channelId, muted: !mySeat.muted });
    } catch (e: any) {
      show(e.message ?? "Could not change your mic", "error");
    }
  }

  async function toggleHand() {
    if (!mySeat) return;
    try {
      await request("stage hand", { channelId, raised: !mySeat.handRaised });
    } catch (e: any) {
      show(e.message ?? "Could not raise your hand", "error");
    }
  }

  async function promote(userId: string) {
    try {
      const res = await request<StageState>("stage promote", { channelId, userId });
      setStage(res);
      show("Speaker promoted.", "success");
    } catch (e: any) {
      show(e.message ?? "Could not promote", "error");
    }
  }

  async function removeSpeaker(userId: string) {
    try {
      const res = await request<StageState>("stage remove", { channelId, userId });
      setStage(res);
      show("Speaker removed from the stage.", "info");
    } catch (e: any) {
      show(e.message ?? "Could not remove", "error");
    }
  }

  async function react(emoji: string) {
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      await request("reaction send", { channelId, emoji });
    } catch (e: any) {
      show(e.message ?? "Reaction failed", "error");
    }
  }

  async function openAnalytics() {
    setAnalyticsOpen(true);
    setKpisLoading(true);
    setKpisError("");
    try {
      const k = await request<ChannelKpis>("channel kpis", { id: channelId });
      setKpis(k);
    } catch (e: any) {
      setKpisError(e.message ?? "Could not load analytics");
    } finally {
      setKpisLoading(false);
    }
  }

  async function saveChannel() {
    setSaving(true);
    try {
      await request("channel update", {
        id: channelId,
        description: editForm.description,
        category: editForm.category,
        cover: editForm.cover,
        pinnedMessage: editForm.pinnedMessage,
        rules: editForm.rules,
        tags: editForm.tags.split(",").map((t) => t.trim()).filter(Boolean),
      });
      const updated = await request<Channel>("channel get", { id: channelId });
      setChannel(updated);
      setEditOpen(false);
      window.dispatchEvent(new Event("rooms:refresh"));
      show("Room updated.", "success");
    } catch (e: any) {
      show(e.message ?? "Could not save the room", "error");
    } finally {
      setSaving(false);
    }
  }

  function share() {
    const url = window.location.href;
    navigator.clipboard
      ?.writeText(url)
      .then(() => show("Room link copied.", "success"))
      .catch(() => show(url, "info"));
  }

  if (loading) return <PageSpinner />;

  if (error) {
    const locked = /vip/i.test(error);
    return (
      <div className="mx-auto max-w-xl py-10">
        <div className="panel relative overflow-hidden p-8 text-center">
          <div className="pointer-events-none absolute -top-20 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-amber-400/20 blur-3xl" />
          <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/30 bg-amber-400/15 text-amber-300">
            <Icon name={locked ? "crown" : "alert"} className="h-6 w-6" />
          </span>
          <h1 className="relative mt-4 font-display text-2xl font-semibold text-white">
            {locked ? "This room lives behind the gold door" : "This room is out of reach"}
          </h1>
          <p className="relative mx-auto mt-2 max-w-sm text-sm text-slate-400">
            {locked
              ? "VIP and Premium members get the lounge, priority mics and the late-night rooms. Upgrade to step inside."
              : error}
          </p>
          <div className="relative mt-6 flex flex-wrap justify-center gap-2">
            {locked && (
              <Link to="/vip" className="btn-vip">
                <Icon name="crown" className="h-4 w-4" />
                See VIP
              </Link>
            )}
            <Link to="/discover" className="btn-ghost">
              Back to discover
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!channel) return null;

  const tabs: { id: typeof tab; label: string; count?: number }[] = [
    { id: "chat", label: "Chat" },
    { id: "people", label: "People", count: channel.memberCount },
    { id: "gifts", label: "Gifts" },
    { id: "about", label: "About" },
  ];

  return (
    <div className="space-y-5">
      <CoverArt coverKey={channel.cover} className="rounded-3xl border border-white/[0.08]">
        <div className="relative flex min-h-[200px] flex-col justify-between gap-5 bg-gradient-to-t from-black/80 via-black/35 to-black/10 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {channel.isVipOnly && (
                <span className="badge-vip backdrop-blur">
                  <Icon name="crown" className="h-3 w-3" />
                  VIP only
                </span>
              )}
              {channel.verificationTier === "verified" && <VerifiedBadge />}
              <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
                {categoryMeta(channel.category).icon} {categoryMeta(channel.category).label}
              </span>
              <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
                {channel.language === "ar" ? "العربية" : "English"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {channel.isMember ? (
                !isHost && (
                  <button onClick={leaveRoom} disabled={joining} className="btn-ghost btn-sm backdrop-blur">
                    {joining ? "Leaving…" : "Leave room"}
                  </button>
                )
              ) : (
                <button onClick={joinRoom} disabled={joining} className="btn-primary btn-sm">
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  {joining ? "Joining…" : "Join room"}
                </button>
              )}
              <button onClick={share} className="icon-btn h-8 w-8 backdrop-blur" title="Copy room link">
                <Icon name="share" className="h-4 w-4" />
              </button>
              {isHost && (
                <button onClick={() => setEditOpen(true)} className="icon-btn h-8 w-8 backdrop-blur" title="Edit room">
                  <Icon name="edit" className="h-4 w-4" />
                </button>
              )}
              <button onClick={openAnalytics} className="icon-btn h-8 w-8 backdrop-blur" title="Room analytics">
                <Icon name="activity" className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">{channel.name}</h1>
              {channel.online > 0 && <LiveBadge label={`${channel.online} online`} />}
            </div>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-white/75">{channel.description}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-white/70">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {channel.online} listening
              </span>
              <span className="flex items-center gap-1.5">
                <Icon name="users" className="h-3.5 w-3.5" />
                {formatNumber(channel.memberCount)} members
              </span>
              {channel.owner && (
                <Link to={`/u/${channel.owner.id}`} className="flex items-center gap-1.5 hover:text-white">
                  <Avatar name={channel.owner.nickname} src={channel.owner.avatarUrl} frame={channel.owner.equippedFrame} size="xs" />
                  Hosted by {channel.owner.nickname}
                </Link>
              )}
              <span className="flex items-center gap-1">
                <Icon name="clock" className="h-3.5 w-3.5" />
                Since {new Date(channel.createdAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })}
              </span>
            </div>
          </div>
        </div>
      </CoverArt>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <section className="panel relative overflow-hidden">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_300px_at_50%_-20%,rgba(124,58,237,.18),transparent_65%)]" />
            <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-violet-400/25 bg-violet-500/15 text-violet-300">
                  <Icon name="mic" className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">On stage</p>
                  <p className="text-xs font-semibold text-white">
                    {stage?.seats.filter(Boolean).length ?? 0} speakers · {stage?.queue.length ?? 0} waiting
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-400">
                <span className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-1">
                  <Icon name="headphones" className="h-3 w-3 text-emerald-300" />
                  {channel.online} listening
                </span>
                {vipUser && (
                  <span className="hidden items-center gap-1 rounded-full border border-amber-300/25 bg-amber-400/10 px-2 py-1 text-amber-200 sm:flex">
                    <Icon name="crown" className="h-3 w-3" />
                    Priority mic
                  </span>
                )}
              </div>
            </div>

            <div className="relative px-4 pb-2 pt-5">
              <div className="grid grid-cols-2 gap-x-2 gap-y-5 sm:grid-cols-4">
                {(stage?.seats ?? Array.from({ length: 8 }, () => null)).map((seat, index) => (
                  <SeatCard
                    key={seat?.userId ?? `empty-${index}`}
                    seat={seat}
                    speaking={Boolean(seat && (seat.speaking || activeSeat === seat.index))}
                    isHost={isHost}
                    onRemove={seat && isHost && seat.index !== 0 ? () => removeSpeaker(seat.userId) : undefined}
                  />
                ))}
              </div>
            </div>

            <div className="relative flex flex-wrap items-center gap-2 border-t border-white/[0.06] px-4 py-3">
              {mySeat ? (
                <>
                  <button onClick={toggleMute} className="btn-ghost btn-sm">
                    <Icon name={mySeat.muted ? "micOff" : "mic"} className="h-3.5 w-3.5" />
                    {mySeat.muted ? "Unmute" : "Mute"}
                  </button>
                  <button onClick={toggleHand} className={`btn-ghost btn-sm ${mySeat.handRaised ? "border-amber-300/40 text-amber-200" : ""}`}>
                    <Icon name="hand" className="h-3.5 w-3.5" />
                    {mySeat.handRaised ? "Lower hand" : "Raise hand"}
                  </button>
                </>
              ) : (
                <button onClick={toggleMic} disabled={micBusy} className="btn-primary btn-sm">
                  <Icon name="mic" className="h-3.5 w-3.5" />
                  {micBusy ? "Working…" : queueEntry ? `In queue · #${queueEntry.position}` : "Take the mic"}
                </button>
              )}
              {mySeat && (
                <button onClick={toggleMic} disabled={micBusy} className="btn-ghost btn-sm">
                  <Icon name="logout" className="h-3.5 w-3.5" />
                  Leave mic
                </button>
              )}
              {queueEntry && !mySeat && (
                <button onClick={toggleMic} className="btn-ghost btn-sm text-rose-300">
                  Leave queue
                </button>
              )}
              {isHost && stage && stage.queue.length > 0 && (
                <button onClick={() => promote(stage.queue[0].userId)} className="btn-ghost btn-sm">
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  Bring up next
                </button>
              )}
              <button
                onClick={() => {
                  setGiftTarget(undefined);
                  setGiftOpen(true);
                }}
                className="btn-vip btn-sm ml-auto"
              >
                <Icon name="gift" className="h-3.5 w-3.5" />
                Send gift
              </button>
            </div>

            {stage && stage.queue.length > 0 && (
              <div className="relative border-t border-white/[0.06] px-4 py-3">
                <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                  <Icon name="clock" className="h-3 w-3" />
                  Mic queue
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {stage.queue.map((q) => (
                    <span
                      key={q.userId}
                      className={`flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 text-[11px] font-semibold ${
                        q.userId === user?.id ? "border-violet-400/40 bg-violet-500/15 text-violet-100" : "border-white/10 bg-white/[0.03] text-slate-300"
                      }`}
                    >
                      <Avatar name={q.nickname} size="xs" />
                      {q.nickname}
                      <span className="text-[9px] text-slate-500">#{q.position}</span>
                      {isHost && (
                        <button onClick={() => promote(q.userId)} className="text-emerald-300 hover:text-emerald-200" title="Promote">
                          <Icon name="check" className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {giftBurst && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                <div className="gift-pop flex items-center gap-3 rounded-2xl border border-amber-300/30 bg-[#171129]/95 px-5 py-4 shadow-2xl backdrop-blur">
                  <span className="text-4xl">{giftBurst.charm?.emoji ?? "🎁"}</span>
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-300">Gift incoming</p>
                    <p className="font-display text-sm font-semibold text-white">
                      {giftBurst.from.nickname} → {giftBurst.to.nickname}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {giftBurst.charm?.name ?? "Gift"} · {formatCredits(giftBurst.amount)} credits
                    </p>
                  </div>
                </div>
              </div>
            )}

            {reactions.map((r) => (
              <span key={r.id} className="reaction-float" style={{ left: `${r.left}%` }} title={r.nickname}>
                {r.emoji}
              </span>
            ))}
          </section>

          <section className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-2">
            <span className="px-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">React</span>
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => react(emoji)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition hover:-translate-y-0.5 hover:bg-white/10"
                title={`Send ${emoji}`}
              >
                {emoji}
              </button>
            ))}
            <button
              onClick={() => {
                setGiftTarget(undefined);
                setGiftOpen(true);
              }}
              className="ml-auto flex items-center gap-1.5 rounded-lg border border-amber-300/25 bg-amber-400/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-400/15"
            >
              <Icon name="gift" className="h-3.5 w-3.5" />
              Gift someone
            </button>
          </section>

          {!channel.isMember && (
            <section className="relative overflow-hidden rounded-2xl border border-violet-400/25 bg-gradient-to-r from-violet-600/20 via-fuchsia-600/10 to-transparent p-4">
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="font-display text-sm font-semibold text-white">You're listening as a guest</p>
                  <p className="mt-0.5 text-xs text-slate-400">Join to chat, take the mic and send gifts in this room.</p>
                </div>
                <button onClick={joinRoom} disabled={joining} className="btn-primary btn-sm shrink-0">
                  {joining ? "Joining…" : "Join the room"}
                </button>
              </div>
            </section>
          )}

          <section className="panel p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <Icon name="users" className="h-4 w-4 text-emerald-300" />
                In the room
              </h3>
              <span className="text-[11px] font-medium text-slate-500">{channel.online} online</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {members.slice(0, 14).map((m) => (
                <Link
                  key={m.id}
                  to={`/u/${m.id}`}
                  className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] py-1 pl-1 pr-2.5 text-[11px] font-medium text-slate-300 transition hover:border-white/20 hover:text-white"
                  title={`${m.nickname}${m.online ? " · online" : ""}`}
                >
                  <Avatar name={m.nickname} src={m.avatarUrl} frame={m.equippedFrame} size="xs" online={m.online} />
                  {m.nickname}
                  {m.role !== "member" && <span className="text-[9px] text-amber-300">{m.role === "owner" ? "👑" : "★"}</span>}
                </Link>
              ))}
              {members.length === 0 && <p className="text-xs text-slate-500">Be the first to join this room.</p>}
            </div>
          </section>
        </div>

        <aside className="panel flex h-[600px] flex-col overflow-hidden lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)]">
          <div className="flex items-center gap-1 border-b border-white/[0.07] p-2">
            {tabs.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition ${
                  tab === item.id ? "bg-violet-500/15 text-white" : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"
                }`}
              >
                {item.label}
                {item.count !== undefined && <span className="text-[9px] text-slate-500">{formatNumber(item.count)}</span>}
              </button>
            ))}
          </div>

          <div ref={chatRef} className="min-h-0 flex-1 overflow-y-auto p-3">
            {tab === "chat" && (
              <div className="space-y-3">
                {channel.pinnedMessage && (
                  <div className="rounded-xl border border-amber-300/20 bg-amber-400/[0.07] px-3 py-2">
                    <p className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-amber-300">
                      <Icon name="star" className="h-3 w-3" />
                      Pinned by the host
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-amber-100/90">{channel.pinnedMessage}</p>
                  </div>
                )}

                {channel.vipLounge && !vipUser && (
                  <div className="rounded-xl border border-amber-300/25 bg-gradient-to-br from-amber-400/10 to-transparent p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                      <Icon name="crown" className="h-3.5 w-3.5" />
                      VIP lounge
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      Reading is open, but only VIP members can speak here.
                    </p>
                    <Link to="/vip" className="btn-vip btn-sm mt-2">
                      Unlock the lounge
                    </Link>
                  </div>
                )}

                {messages.length === 0 && (
                  <EmptyState compact icon="message" title="The room is quiet" description="Be the first to say something." />
                )}

                {messages.map((m, i) => {
                  const prev = messages[i - 1];
                  const grouped =
                    prev &&
                    prev.senderId === m.senderId &&
                    new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;
                  const mine = m.senderId === user?.id;
                  if (m.type === "gift") {
                    return (
                      <div key={m.id} className="flex items-center gap-2 rounded-xl border border-amber-300/20 bg-amber-400/[0.07] px-3 py-2">
                        <span className="text-lg">🎁</span>
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-semibold text-amber-100">{m.body}</p>
                          <p className="text-[9px] text-slate-500">{clock(m.createdAt)}</p>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div key={m.id} className={`flex gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                      {!grouped ? (
                        <Link to={`/u/${m.senderId}`} className="shrink-0">
                          <Avatar name={m.senderNickname} frame={m.senderFrame} size="sm" />
                        </Link>
                      ) : (
                        <span className="w-8 shrink-0" />
                      )}
                      <div className={`min-w-0 max-w-[85%] ${mine ? "items-end text-right" : ""} flex flex-col`}>
                        {!grouped && (
                          <div className={`mb-0.5 flex items-center gap-1.5 ${mine ? "justify-end" : ""}`}>
                            <span className="text-[11px] font-semibold text-slate-300">{mine ? "You" : m.senderNickname}</span>
                            {m.senderVipTier !== "free" && <Icon name="crown" className="h-2.5 w-2.5 text-amber-300" />}
                            <span className="text-[9px] text-slate-600">{clock(m.createdAt)}</span>
                          </div>
                        )}
                        <div
                          className={`inline-block rounded-2xl px-3 py-1.5 text-[13px] leading-relaxed ${
                            mine
                              ? "rounded-br-md bg-violet-500/25 text-violet-50"
                              : "rounded-bl-md bg-white/[0.06] text-slate-200"
                          }`}
                        >
                          {m.body}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "people" && (
              <div className="space-y-1">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center gap-2.5 rounded-xl px-1.5 py-2 transition hover:bg-white/[0.04]">
                    <Link to={`/u/${m.id}`} className="shrink-0">
                      <Avatar name={m.nickname} src={m.avatarUrl} frame={m.equippedFrame} size="sm" online={m.online} />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link to={`/u/${m.id}`} className="flex items-center gap-1.5 truncate text-xs font-semibold text-white hover:text-violet-200">
                        {m.nickname}
                        <VipBadge tier={m.vipTier} showLabel={false} />
                      </Link>
                      <p className="text-[10px] text-slate-500">LV {m.level} · {m.reputationPoints.toLocaleString()} rep</p>
                    </div>
                    {m.role !== "member" && <RoleBadge role={m.role} />}
                    {m.id !== user?.id && (
                      <button
                        onClick={() => {
                          setGiftTarget(m.id);
                          setGiftOpen(true);
                        }}
                        className="icon-btn-sm"
                        title={`Send ${m.nickname} a gift`}
                      >
                        <Icon name="gift" className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {members.length === 0 && <EmptyState compact icon="users" title="No members yet" />}
              </div>
            )}

            {tab === "gifts" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-300/20 bg-gradient-to-br from-amber-400/10 to-transparent p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                    <Icon name="gift" className="h-3.5 w-3.5" />
                    Support the room
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                    Gifts boost the host's reputation and show up on the StarGifts board.
                  </p>
                  <button
                    onClick={() => {
                      setGiftTarget(undefined);
                      setGiftOpen(true);
                    }}
                    className="btn-vip btn-sm mt-2"
                  >
                    Send a gift
                  </button>
                </div>

                {giftBoard && giftBoard.topGifters.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Top gifters here</p>
                    <div className="space-y-1">
                      {giftBoard.topGifters.slice(0, 5).map((g, i) => (
                        <div key={g.userId} className="flex items-center gap-2 rounded-lg px-1 py-1">
                          <span className="w-3 text-[10px] font-bold text-slate-500">{i + 1}</span>
                          <Avatar name={g.nickname} size="xs" />
                          <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-slate-300">{g.nickname}</span>
                          <span className="flex items-center gap-1 text-[10px] font-bold text-amber-200">
                            <Icon name="coin" className="h-3 w-3" />
                            {formatNumber(g.credits)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Recent gifts</p>
                  <div className="space-y-1.5">
                    {gifts.map((g) => (
                      <div key={g.id} className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
                        <span className="text-lg">{g.charm?.emoji ?? "🎁"}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] text-slate-300">
                            <span className="font-semibold text-white">{g.from.nickname}</span> →{" "}
                            <span className="font-semibold text-white">{g.to.nickname}</span>
                          </p>
                          <p className="text-[9px] text-slate-500">
                            {g.charm?.name ?? "Gift"} · {timeAgo(g.createdAt)}
                          </p>
                        </div>
                        <span className="text-[10px] font-bold text-amber-200">{formatNumber(g.amount)}</span>
                      </div>
                    ))}
                    {gifts.length === 0 && <p className="py-4 text-center text-[11px] text-slate-500">No gifts yet. Be the first.</p>}
                  </div>
                </div>
              </div>
            )}

            {tab === "about" && (
              <div className="space-y-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">About this room</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{channel.description}</p>
                </div>
                {channel.rules && (
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Rules</p>
                    <p className="mt-1.5 whitespace-pre-line rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs leading-relaxed text-slate-300">
                      {channel.rules}
                    </p>
                  </div>
                )}
                {channel.tags.length > 0 && (
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Tags</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {channel.tags.map((tag) => (
                        <span key={tag} className="chip py-1 text-[10px]">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {channel.owner && (
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Host</p>
                    <Link
                      to={`/u/${channel.owner.id}`}
                      className="mt-1.5 flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5 transition hover:border-white/15"
                    >
                      <Avatar name={channel.owner.nickname} src={channel.owner.avatarUrl} frame={channel.owner.equippedFrame} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                          {channel.owner.nickname}
                          <VipBadge tier={channel.owner.vipTier} showLabel={false} />
                        </p>
                        <p className="text-[10px] text-slate-500">Level {channel.owner.level}</p>
                      </div>
                      <Icon name="chevronRight" className="h-4 w-4 text-slate-600" />
                    </Link>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5">
                    <p className="text-[9px] uppercase tracking-wider text-slate-500">Created</p>
                    <p className="mt-0.5 text-xs font-semibold text-white">
                      {new Date(channel.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5">
                    <p className="text-[9px] uppercase tracking-wider text-slate-500">Language</p>
                    <p className="mt-0.5 text-xs font-semibold text-white">{channel.language === "ar" ? "العربية" : "English"}</p>
                  </div>
                </div>
                <button onClick={share} className="btn-ghost btn-sm w-full">
                  <Icon name="share" className="h-3.5 w-3.5" />
                  Share this room
                </button>
              </div>
            )}
          </div>

          {tab === "chat" && (
            <div className="border-t border-white/[0.07] p-2.5">
              {emojiOpen && (
                <div className="mb-2 flex flex-wrap gap-1">
                  {CHAT_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => setText((t) => (t + emoji).slice(0, 500))}
                      className="flex h-7 w-7 items-center justify-center rounded-md text-base hover:bg-white/10"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="flex items-end gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => setEmojiOpen((o) => !o)}
                  className="icon-btn-sm h-9 w-9 shrink-0 border border-white/10"
                  title="Emoji"
                >
                  <span className="text-base">🙂</span>
                </button>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={500}
                  placeholder={
                    !user
                      ? "Sign in to chat"
                      : !channel.isMember
                        ? "Join the room to chat"
                        : channel.vipLounge && !vipUser
                          ? "VIP members can chat here"
                          : "Say something…"
                  }
                  disabled={!canChat}
                  className="input h-9 flex-1 py-1.5 text-[13px]"
                />
                <button
                  type="submit"
                  disabled={!text.trim() || sending || !canChat}
                  className="btn-primary h-9 w-9 shrink-0 rounded-xl p-0"
                  title="Send"
                >
                  <Icon name="send" className="h-4 w-4" />
                </button>
              </form>
              <div className="mt-1.5 flex items-center justify-between px-1 text-[9px] text-slate-600">
                <span>{text.length}/500</span>
                {!user ? (
                  <Link to="/login" className="font-semibold text-violet-300 hover:text-violet-200">
                    Log in to join
                  </Link>
                ) : !channel.isMember ? (
                  <button onClick={joinRoom} className="font-semibold text-violet-300 hover:text-violet-200">
                    Join to chat
                  </button>
                ) : (
                  <span>Be kind. Take the mic. Have fun.</span>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>

      {related.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title">More rooms like this</h2>
            <Link to="/discover" className="text-xs font-semibold text-violet-300 hover:text-violet-200">
              Browse all
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((c) => (
              <ChannelCard key={c.id} channel={c} />
            ))}
          </div>
        </section>
      )}

      <GiftPicker
        open={giftOpen}
        onClose={() => setGiftOpen(false)}
        channelId={channelId}
        recipients={recipients}
        defaultRecipientId={giftTarget ?? (channel.ownerId !== user?.id ? channel.ownerId : recipients[0]?.id)}
        onSent={(g) => setGifts((prev) => [g, ...prev].slice(0, 12))}
      />

      <Modal
        open={analyticsOpen}
        onClose={() => setAnalyticsOpen(false)}
        title="Room analytics"
        description="VIP-only insight into who is showing up, talking and gifting."
        size="lg"
      >
        {!vipUser ? (
          <div className="py-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/30 bg-amber-400/15 text-amber-300">
              <Icon name="crown" className="h-5 w-5" />
            </span>
            <p className="mt-3 font-display text-lg font-semibold text-white">Analytics is a VIP perk</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
              See 7-day message volume, active members, VIP conversion and the people sending the most gifts.
            </p>
            <Link to="/vip" onClick={() => setAnalyticsOpen(false)} className="btn-vip mt-4">
              Unlock VIP analytics
            </Link>
          </div>
        ) : kpisLoading ? (
          <Spinner label="Counting the room…" />
        ) : kpisError ? (
          <EmptyState compact icon="alert" title="Analytics unavailable" description={kpisError} />
        ) : kpis ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <StatTile icon="users" label="Members" value={formatNumber(kpis.memberCount)} hint={`+${kpis.newMembers7d} this week`} />
              <StatTile icon="message" label="Messages (24h)" value={formatNumber(kpis.messages24h)} hint={`${kpis.messageCount} all time`} accent="sky" />
              <StatTile icon="activity" label="Active members" value={formatNumber(kpis.activeMembers24h)} hint="last 24h" accent="emerald" />
              <StatTile icon="crown" label="VIP members" value={`${Math.round(kpis.vipConversionRate * 100)}%`} hint={`${kpis.vipMemberCount} of ${kpis.memberCount}`} accent="gold" />
              <StatTile icon="gift" label="Gift credits" value={formatNumber(kpis.giftCredits)} hint={`${kpis.giftCount} gifts this week`} accent="rose" />
              <StatTile icon="headphones" label="Listening now" value={formatNumber(kpis.online)} hint="live presence" />
            </div>

            <div className="panel p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-white">Messages · last 7 days</h4>
                <span className="text-[10px] text-slate-500">{kpis.messages24h} today</span>
              </div>
              <div className="mt-3 flex h-28 items-end gap-2">
                {kpis.histogram.map((d) => {
                  const max = Math.max(1, ...kpis.histogram.map((x) => x.count));
                  return (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className="w-full rounded-t-md bg-gradient-to-t from-violet-600/60 to-fuchsia-400/80 transition-all"
                          style={{ height: `${Math.max(4, (d.count / max) * 100)}%` }}
                          title={`${d.count} messages`}
                        />
                      </div>
                      <span className="text-[9px] font-medium text-slate-500">{d.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="panel p-3">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Top gifters</p>
                {kpis.topGifters.map((g, i) => (
                  <div key={`${g.nickname}-${i}`} className="flex items-center gap-2 py-1 text-xs">
                    <span className="w-3 text-[10px] text-slate-500">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-300">{g.nickname}</span>
                    <span className="font-bold text-amber-200">{formatNumber(g.amount)}</span>
                  </div>
                ))}
                {kpis.topGifters.length === 0 && <p className="py-2 text-[11px] text-slate-500">No gifts yet.</p>}
              </div>
              <div className="panel p-3">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Top receivers</p>
                {kpis.topReceivers.map((g, i) => (
                  <div key={`${g.nickname}-${i}`} className="flex items-center gap-2 py-1 text-xs">
                    <span className="w-3 text-[10px] text-slate-500">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-300">{g.nickname}</span>
                    <span className="font-bold text-fuchsia-200">{formatNumber(g.amount)}</span>
                  </div>
                ))}
                {kpis.topReceivers.length === 0 && <p className="py-2 text-[11px] text-slate-500">No gifts yet.</p>}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit your room"
        description="Update the mood, the rules and the cover."
        size="lg"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setEditOpen(false)}>
              Cancel
            </button>
            <button className="btn-primary" onClick={saveChannel} disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="label">Description</label>
            <textarea
              value={editForm.description}
              onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
              maxLength={240}
              className="textarea min-h-[90px]"
            />
            <p className="mt-1 text-right text-[10px] text-slate-600">{editForm.description.length}/240</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Category</label>
              <select
                value={editForm.category}
                onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))}
                className="select"
              >
                {CATEGORIES.filter((c) => c.id !== "all").map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Tags (comma separated)</label>
              <input
                value={editForm.tags}
                onChange={(e) => setEditForm((f) => ({ ...f, tags: e.target.value }))}
                className="input"
                placeholder="music, chill, late night"
              />
            </div>
          </div>
          <div>
            <label className="label">Cover</label>
            <div className="grid grid-cols-5 gap-2">
              {COVER_KEYS.map((key) => (
                <button
                  key={key}
                  onClick={() => setEditForm((f) => ({ ...f, cover: key }))}
                  className={`relative h-14 overflow-hidden rounded-xl border-2 bg-gradient-to-br transition ${
                    cover(key).gradient
                  } ${editForm.cover === key ? "border-white" : "border-transparent hover:border-white/30"}`}
                  title={cover(key).label}
                >
                  {editForm.cover === key && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <Icon name="check" className="h-4 w-4 text-white" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Pinned message</label>
            <input
              value={editForm.pinnedMessage}
              onChange={(e) => setEditForm((f) => ({ ...f, pinnedMessage: e.target.value }))}
              maxLength={200}
              className="input"
              placeholder="What should everyone see first?"
            />
          </div>
          <div>
            <label className="label">Rules</label>
            <textarea
              value={editForm.rules}
              onChange={(e) => setEditForm((f) => ({ ...f, rules: e.target.value }))}
              maxLength={500}
              className="textarea min-h-[100px]"
              placeholder="One rule per line."
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
