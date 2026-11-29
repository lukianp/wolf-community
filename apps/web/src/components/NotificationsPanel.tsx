import { useEffect } from "react";
import Avatar from "./Avatar";
import Icon from "./Icon";
import { timeAgo } from "../lib/format";
import { request } from "../socket";
import { useNotifications } from "../store";
import type { NotificationItem } from "../lib/types";

export default function NotificationsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const items = useNotifications((s) => s.items);
  const setItems = useNotifications((s) => s.setItems);
  const markAllRead = useNotifications((s) => s.markAllRead);

  useEffect(() => {
    if (!open) return;
    markAllRead();
    request<{ items: NotificationItem[] }>("notification list")
      .then((r) => setItems(r.items ?? []))
      .catch(() => {});
  }, [open, setItems, markAllRead]);

  if (!open) return null;

  const iconFor = (type: string) =>
    type === "gift" ? "gift" : type === "follow" ? "users" : type === "system" ? "sparkles" : "bell";

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="panel-strong pop-in absolute right-0 top-12 z-50 w-[min(390px,calc(100vw-2rem))] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
          <div>
            <p className="font-display text-sm font-semibold text-white">Notifications</p>
            <p className="text-[11px] text-slate-500">Gifts, follows and community news</p>
          </div>
          <button onClick={onClose} className="icon-btn-sm">
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <span className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-400">
                <Icon name="bell" className="h-4 w-4" />
              </span>
              <p className="text-sm font-medium text-slate-300">You're all caught up</p>
              <p className="mt-0.5 text-xs text-slate-500">Gifts and new followers will show up here.</p>
            </div>
          ) : (
            items.map((n) => (
              <div key={n.id} className="flex items-start gap-3 rounded-xl px-2.5 py-2.5 transition hover:bg-white/[0.04]">
                {n.actor ? (
                  <Avatar name={n.actor.nickname} src={n.actor.avatarUrl} frame={n.actor.equippedFrame} size="sm" />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-violet-400/25 bg-violet-500/15 text-violet-300">
                    <Icon name={iconFor(n.type)} className="h-4 w-4" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] leading-snug text-slate-200">{n.text}</p>
                  <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">{timeAgo(n.createdAt)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
