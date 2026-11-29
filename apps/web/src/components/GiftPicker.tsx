import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "./Avatar";
import Icon from "./Icon";
import Modal from "./Modal";
import Spinner from "./Spinner";
import { RarityBadge, rarityText } from "./Badge";
import { request } from "../socket";
import { useAuth } from "../store";
import { useToast } from "./Toast";
import { formatCredits } from "../lib/format";
import type { Charm, Gift } from "../lib/types";

export type GiftRecipient = {
  id: string;
  nickname: string;
  vipTier?: string;
  level?: number;
  equippedFrame?: string | null;
};

export default function GiftPicker({
  open,
  onClose,
  channelId,
  recipients = [],
  defaultRecipientId,
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  channelId?: string;
  recipients?: GiftRecipient[];
  defaultRecipientId?: string;
  onSent?: (gift: Gift) => void;
}) {
  const { user, token, setAuth } = useAuth();
  const { show } = useToast();
  const [charms, setCharms] = useState<Charm[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string>("");
  const [recipientId, setRecipientId] = useState<string>("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    request<Charm[]>("gift catalog")
      .then((list) => {
        setCharms(list);
        setSelected((cur) => cur || list[0]?.id || "");
      })
      .catch((e) => show(e.message, "error"))
      .finally(() => setLoading(false));
  }, [open, show]);

  const recipientKey = recipients.map((r) => r.id).join(",");

  useEffect(() => {
    if (!open) return;
    setRecipientId((cur) => {
      if (cur && recipients.some((r) => r.id === cur)) return cur;
      return defaultRecipientId ?? recipients[0]?.id ?? "";
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultRecipientId, recipientKey]);

  const charm = charms.find((c) => c.id === selected) ?? null;
  const recipient = recipients.find((r) => r.id === recipientId) ?? null;
  const balance = user?.credits ?? 0;
  const canAfford = charm ? balance >= charm.price : false;

  async function send() {
    if (!charm || !recipient) return;
    setSending(true);
    try {
      const res = await request<{ ok: boolean; charm: Charm; credits: number; gift: Gift }>("gift send", {
        toUserId: recipient.id,
        charmId: charm.id,
        channelId,
      });
      if (user && token) setAuth(token, { ...user, credits: res.credits });
      show(`${charm.emoji} ${charm.name} sent to ${recipient.nickname}`, "success");
      onSent?.(res.gift);
      onClose();
    } catch (e: any) {
      show(e.message ?? "Could not send the gift", "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Send a gift"
      description="Credits go straight to the creator's reputation. Pick something loud."
      size="lg"
      footer={
        <>
          <span className="mr-auto flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <Icon name="coin" className="h-4 w-4 text-amber-300" />
            {formatCredits(balance)} credits
          </span>
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!charm || !recipient || !canAfford || sending} onClick={send}>
            {sending ? "Sending…" : charm ? `Send ${charm.emoji} · ${charm.price}` : "Send gift"}
          </button>
        </>
      }
    >
      {!user ? (
        <div className="py-8 text-center">
          <p className="text-sm text-slate-400">Sign in to send gifts and cheer people on.</p>
          <Link to="/login" className="btn-primary mt-4">
            Log in
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <label className="label">Recipient</label>
            {recipients.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-400">
                Pick someone from the room's stage or audience to gift.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {recipients.map((r) => {
                  const active = r.id === recipientId;
                  return (
                    <button
                      key={r.id}
                      onClick={() => setRecipientId(r.id)}
                      className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs font-semibold transition ${
                        active
                          ? "border-violet-400/50 bg-violet-500/15 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20"
                      }`}
                    >
                      <Avatar name={r.nickname} frame={r.equippedFrame} size="xs" />
                      {r.nickname}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="label">Gift</label>
            {loading ? (
              <Spinner label="Opening the gift shop…" />
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {charms.map((c) => {
                  const active = c.id === selected;
                  return (
                    <button
                      key={c.id}
                      onClick={() => setSelected(c.id)}
                      className={`group relative flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition ${
                        active
                          ? "border-violet-400/60 bg-violet-500/10 shadow-glow"
                          : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.05]"
                      }`}
                    >
                      <div className="flex w-full items-start justify-between">
                        <span className={`text-3xl transition group-hover:scale-110 ${active ? "scale-110" : ""}`}>{c.emoji}</span>
                        <RarityBadge rarity={c.rarity} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">{c.name}</p>
                        <p className="line-clamp-2 text-[11px] leading-snug text-slate-500">{c.description}</p>
                      </div>
                      <span className={`mt-auto inline-flex items-center gap-1 text-xs font-bold ${rarityText(c.rarity)}`}>
                        <Icon name="coin" className="h-3.5 w-3.5" />
                        {formatCredits(c.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {!canAfford && charm && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-3">
              <p className="text-xs font-medium text-amber-200">You need {formatCredits(charm.price - balance)} more credits.</p>
              <Link to="/store" className="btn-vip btn-sm" onClick={onClose}>
                Top up
              </Link>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
