import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import Avatar from "./Avatar";
import ChannelCard from "./ChannelCard";
import Icon, { type IconName } from "./Icon";
import NotificationsPanel from "./NotificationsPanel";
import SearchPalette from "./SearchPalette";
import Logo from "./Logo";
import { VipBadge } from "./Badge";
import { useToast } from "./Toast";
import { formatCredits } from "../lib/format";
import { useI18n } from "../i18n";
import { on, request } from "../socket";
import { useAuth, useNotifications, usePresence } from "../store";
import type { Channel, NotificationItem } from "../lib/types";

type NavItem = { to: string; icon: IconName; key: string };

const exploreNav: NavItem[] = [
  { to: "/discover", icon: "compass", key: "discover" },
  { to: "/events", icon: "calendar", key: "events" },
  { to: "/gaming", icon: "gamepad", key: "gaming" },
  { to: "/leaderboard", icon: "trophy", key: "leaderboard" },
];

const youNav: NavItem[] = [
  { to: "/missions", icon: "sparkles", key: "missions" },
  { to: "/store", icon: "store", key: "store" },
  { to: "/charms", icon: "gift", key: "gifts" },
  { to: "/contacts", icon: "users", key: "contacts" },
];

function NavLinkItem({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const { t } = useI18n();
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}
    >
      <Icon name={item.icon} className="nav-icon h-[18px] w-[18px]" />
      <span>{t(item.key)}</span>
    </NavLink>
  );
}

function SidebarContent({
  rooms,
  onNavigate,
  onSearch,
}: {
  rooms: Channel[];
  onNavigate?: () => void;
  onSearch: () => void;
}) {
  const user = useAuth((s) => s.user);
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-3 pt-5">
        <Link to="/discover" onClick={onNavigate}>
          <Logo />
        </Link>
      </div>

      <div className="px-4 pb-2">
        <button
          onClick={onSearch}
          className="flex w-full items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left text-xs font-medium text-slate-500 transition hover:border-white/20 hover:text-slate-300"
        >
          <Icon name="search" className="h-4 w-4" />
          <span className="flex-1">{t("searchPlaceholder")}</span>
          <kbd className="rounded border border-white/10 bg-white/[0.05] px-1 py-0.5 text-[9px] font-bold">⌘K</kbd>
        </button>
      </div>

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <nav className="mt-2 space-y-1">
          <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">Explore</p>
          {exploreNav.map((item) => (
            <NavLinkItem key={item.to} item={item} onNavigate={onNavigate} />
          ))}
          <p className="px-3 pb-1 pt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">You</p>
          {youNav.map((item) => (
            <NavLinkItem key={item.to} item={item} onNavigate={onNavigate} />
          ))}
        </nav>

        <div className="mt-5 px-1">
          <div className="flex items-center justify-between px-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">{t("yourRooms")}</p>
            <Link to="/create" onClick={onNavigate} className="text-slate-500 transition hover:text-violet-300" title={t("createRoom")}>
              <Icon name="plus" className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-1.5 space-y-0.5">
            {user && rooms.length > 0 ? (
              rooms.slice(0, 6).map((room) => <ChannelCard key={room.id} channel={room} variant="compact" />)
            ) : (
              <p className="px-2 py-2 text-[11px] leading-relaxed text-slate-600">
                {user ? "No rooms yet. Find your pack or start your own." : "Log in to see the rooms you belong to."}
              </p>
            )}
          </div>
          <Link
            to="/create"
            onClick={onNavigate}
            className="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-white/15 px-3 py-2 text-[11px] font-semibold text-slate-400 transition hover:border-violet-400/40 hover:text-violet-200"
          >
            <Icon name="plus" className="h-3.5 w-3.5" />
            {t("createRoom")}
          </Link>
        </div>
      </div>

      <div className="space-y-3 border-t border-white/[0.06] p-3.5">
        <Link
          to="/vip"
          onClick={onNavigate}
          className="group relative block overflow-hidden rounded-2xl border border-amber-300/25 bg-gradient-to-br from-amber-400/15 via-fuchsia-500/10 to-violet-600/20 p-3.5 transition hover:border-amber-300/40"
        >
          <div className="absolute -right-5 -top-6 h-20 w-20 rounded-full bg-amber-300/20 blur-2xl" />
          <div className="relative flex items-center gap-2 text-amber-200">
            <Icon name="crown" className="h-4 w-4" />
            <span className="text-[10px] font-bold uppercase tracking-[0.16em]">
              {user?.vipTier === "premium" ? "Premium member" : user?.vipTier === "vip" ? "Go Premium" : "Unlock VIP"}
            </span>
          </div>
          <p className="relative mt-1.5 text-[11px] leading-snug text-slate-300">
            {user?.vipTier === "premium"
              ? "The gold room, priority mics and every premium perk are yours."
              : "Priority mics, the gold lounge and a crown next to your name."}
          </p>
          <span className="relative mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-amber-200">
            {user?.vipTier === "free" ? "From 1,000 credits" : "See your perks"}
            <Icon name="arrowRight" className="h-3 w-3 transition group-hover:translate-x-0.5" />
          </span>
        </Link>

        {user ? (
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-2.5">
            <div className="flex items-center gap-2.5">
              <Link to="/profile" onClick={onNavigate}>
                <Avatar name={user.nickname} src={user.avatarUrl} frame={user.equippedFrame} size="md" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to="/profile"
                  onClick={onNavigate}
                  className="flex items-center gap-1.5 truncate text-sm font-semibold text-white hover:text-violet-200"
                >
                  {user.nickname}
                  <VipBadge tier={user.vipTier} showLabel={false} />
                </Link>
                <p className="text-[10px] font-medium text-slate-500">Level {user.level} · {user.reputationPoints.toLocaleString()} rep</p>
              </div>
              <Link
                to="/store"
                onClick={onNavigate}
                className="flex items-center gap-1 rounded-full border border-amber-300/20 bg-amber-400/10 px-2 py-1 text-[10px] font-bold text-amber-200"
                title="Credits"
              >
                <Icon name="coin" className="h-3 w-3" />
                {formatCredits(user.credits)}
              </Link>
            </div>
            <div className="mt-2 flex gap-1.5">
              <Link to="/profile" onClick={onNavigate} className="btn-ghost btn-sm flex-1">
                <Icon name="user" className="h-3.5 w-3.5" />
                Profile
              </Link>
              <button
                onClick={() => {
                  useAuth.getState().logout();
                  onNavigate?.();
                  navigate("/discover");
                }}
                className="icon-btn-sm border border-white/10"
                title="Log out"
              >
                <Icon name="logout" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Link to="/login" onClick={onNavigate} className="btn-ghost btn-sm">
              {t("login")}
            </Link>
            <Link to="/register" onClick={onNavigate} className="btn-primary btn-sm">
              {t("register")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Shell() {
  const { t, lang, setLang } = useI18n();
  const user = useAuth((s) => s.user);
  const token = useAuth((s) => s.token);
  const presenceCount = usePresence((s) => s.count);
  const presenceUsers = usePresence((s) => s.users);
  const setPresence = usePresence((s) => s.setPresence);
  const unread = useNotifications((s) => s.unread);
  const pushNotification = useNotifications((s) => s.push);
  const { show } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [banner, setBanner] = useState("");
  const [bannerHidden, setBannerHidden] = useState(false);
  const [rooms, setRooms] = useState<Channel[]>([]);

  useEffect(() => {
    setDrawer(false);
    setMenuOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handler = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((s) => !s);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    request<{ count: number; users: any[] }>("presence online")
      .then((r) => setPresence(r.count, r.users))
      .catch(() => {});
    const off = on("presence global", (p: any) => setPresence(p.count ?? 0, p.users ?? []));
    return off;
  }, [setPresence]);

  useEffect(() => {
    request<{ message: string }>("banner get")
      .then((r) => setBanner(r.message ?? ""))
      .catch(() => {});
    const off = on("banner update", (p: any) => setBanner(p?.message ?? ""));
    return off;
  }, []);

  useEffect(() => {
    setBannerHidden(false);
  }, [banner]);

  useEffect(() => {
    const off = on("notification new", (n: any) => {
      const item: NotificationItem = {
        id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: n?.type ?? "info",
        text: n?.text ?? "Something happened",
        createdAt: n?.createdAt ?? new Date().toISOString(),
        actor: n?.actor ?? null,
      };
      pushNotification(item);
      show(item.text, "info");
    });
    return off;
  }, [pushNotification, show]);

  useEffect(() => {
    if (!token) {
      setRooms([]);
      return;
    }
    const load = () =>
      request<Channel[]>("channel mine")
        .then((list) => setRooms(list))
        .catch(() => {});
    load();
    window.addEventListener("rooms:refresh", load);
    return () => window.removeEventListener("rooms:refresh", load);
  }, [token]);

  const mobileNav = [
    { to: "/discover", icon: "compass" as IconName, label: t("discover") },
    { to: "/missions", icon: "sparkles" as IconName, label: t("missions") },
    { to: "/events", icon: "calendar" as IconName, label: t("events") },
    { to: "/store", icon: "store" as IconName, label: t("store") },
    user
      ? { to: "/profile", icon: "user" as IconName, label: t("profile") }
      : { to: "/login", icon: "user" as IconName, label: t("login") },
  ];

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[268px] border-r border-white/[0.06] bg-[#08060f]/85 backdrop-blur-xl lg:block">
        <SidebarContent rooms={rooms} onSearch={() => setSearch(true)} />
      </aside>

      <div className="lg:pl-[268px]">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#07060d]/80 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-4 sm:px-6">
            <button className="icon-btn h-9 w-9 lg:hidden" onClick={() => setDrawer(true)} aria-label="Open menu">
              <Icon name="menu" className="h-5 w-5" />
            </button>
            <Link to="/discover" className="lg:hidden">
              <Logo compact />
            </Link>

            <button
              onClick={() => setSearch(true)}
              className="hidden w-72 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2 text-left text-xs font-medium text-slate-500 transition hover:border-white/20 hover:text-slate-300 md:flex xl:w-96"
            >
              <Icon name="search" className="h-4 w-4" />
              <span className="flex-1">{t("searchPlaceholder")}</span>
              <kbd className="rounded border border-white/10 bg-white/[0.05] px-1 py-0.5 text-[9px] font-bold">⌘K</kbd>
            </button>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              <button onClick={() => setSearch(true)} className="icon-btn h-9 w-9 md:hidden" aria-label="Search">
                <Icon name="search" className="h-4 w-4" />
              </button>

              <div
                className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1.5 sm:flex"
                title={`${presenceCount} members online`}
              >
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span className="text-[11px] font-bold text-slate-300">
                  {presenceCount} <span className="hidden font-medium text-slate-500 lg:inline">online</span>
                </span>
                {presenceUsers.length > 0 && (
                  <span className="hidden items-center -space-x-1.5 xl:flex">
                    {presenceUsers.slice(0, 3).map((u) => (
                      <Avatar key={u.id} name={u.nickname} src={u.avatarUrl} frame={u.equippedFrame} size="xs" className="ring-2 ring-[#0a0813]" />
                    ))}
                  </span>
                )}
              </div>

              {user && (
                <Link
                  to="/store"
                  className="flex items-center gap-1.5 rounded-full border border-amber-300/20 bg-amber-400/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-400/15"
                  title="Your credits"
                >
                  <Icon name="coin" className="h-3.5 w-3.5" />
                  {formatCredits(user.credits)}
                </Link>
              )}

              <button
                onClick={() => setLang(lang === "en" ? "ar" : "en")}
                className="icon-btn h-9 w-9 text-[10px] font-bold"
                title="Switch language"
              >
                {lang === "en" ? "AR" : "EN"}
              </button>

              <div className="relative">
                <button
                  onClick={() => setNotifOpen((o) => !o)}
                  className="icon-btn relative h-9 w-9"
                  aria-label="Notifications"
                >
                  <Icon name="bell" className="h-4 w-4" />
                  {unread > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-fuchsia-500 px-1 text-[9px] font-bold text-white">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </button>
                <NotificationsPanel open={notifOpen} onClose={() => setNotifOpen(false)} />
              </div>

              {user ? (
                <div className="relative">
                  <button
                    onClick={() => setMenuOpen((m) => !m)}
                    className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] p-1 transition hover:border-white/20 sm:pr-2"
                  >
                    <Avatar name={user.nickname} src={user.avatarUrl} frame={user.equippedFrame} size="sm" />
                    <span className="hidden max-w-[90px] truncate text-xs font-semibold text-slate-200 sm:block">{user.nickname}</span>
                    <Icon name="chevronDown" className="hidden h-3.5 w-3.5 text-slate-500 sm:block" />
                  </button>
                  {menuOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                      <div className="panel-strong pop-in absolute right-0 top-12 z-50 w-60 overflow-hidden p-1.5 shadow-2xl">
                        <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.03] px-2.5 py-2.5">
                          <Avatar name={user.nickname} src={user.avatarUrl} frame={user.equippedFrame} size="md" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">{user.nickname}</p>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <VipBadge tier={user.vipTier} />
                              <span className="text-[10px] font-medium text-slate-500">LV {user.level}</span>
                            </div>
                          </div>
                        </div>
                        <div className="mt-1.5 space-y-0.5">
                          {[
                            { to: "/profile", icon: "user" as IconName, label: t("profile") },
                            { to: "/missions", icon: "sparkles" as IconName, label: t("missions") },
                            { to: "/store", icon: "store" as IconName, label: t("store") },
                            { to: "/vip", icon: "crown" as IconName, label: "VIP & Premium" },
                            { to: "/admin", icon: "shield" as IconName, label: t("admin") },
                          ].map((item) => (
                            <Link
                              key={item.to}
                              to={item.to}
                              onClick={() => setMenuOpen(false)}
                              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
                            >
                              <Icon name={item.icon} className="h-4 w-4 text-slate-500" />
                              {item.label}
                            </Link>
                          ))}
                        </div>
                        <div className="my-1.5 h-px bg-white/[0.07]" />
                        <button
                          onClick={() => {
                            useAuth.getState().logout();
                            setMenuOpen(false);
                            navigate("/discover");
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/10"
                        >
                          <Icon name="logout" className="h-4 w-4" />
                          {t("logout")}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link to="/login" className="btn-ghost btn-sm hidden sm:inline-flex">
                    {t("login")}
                  </Link>
                  <Link to="/register" className="btn-primary btn-sm">
                    {t("register")}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:pb-14">
          {banner && !bannerHidden && (
            <div className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-300/20 bg-gradient-to-r from-amber-400/10 via-fuchsia-500/10 to-violet-500/10 px-4 py-2.5">
              <Icon name="sparkles" className="h-4 w-4 shrink-0 text-amber-300" />
              <p className="min-w-0 flex-1 text-xs font-medium text-amber-100/90 sm:text-sm">{banner}</p>
              <button onClick={() => setBannerHidden(true)} className="icon-btn-sm" aria-label="Dismiss banner">
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-[100] lg:hidden">
          <div className="fade-in absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="pop-in absolute inset-y-0 left-0 w-[286px] max-w-[86vw] border-r border-white/10 bg-[#0a0813] shadow-2xl">
            <button
              onClick={() => setDrawer(false)}
              className="absolute right-3 top-4 z-10 icon-btn-sm"
              aria-label="Close menu"
            >
              <Icon name="x" className="h-4 w-4" />
            </button>
            <SidebarContent
              rooms={rooms}
              onNavigate={() => setDrawer(false)}
              onSearch={() => {
                setDrawer(false);
                setSearch(true);
              }}
            />
          </div>
        </div>
      )}

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.07] bg-[#08060f]/95 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-2 py-1.5">
          {mobileNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold transition ${
                  isActive ? "text-violet-300" : "text-slate-500"
                }`
              }
            >
              <Icon name={item.icon} className="h-5 w-5" />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>

      <SearchPalette open={search} onClose={() => setSearch(false)} />
    </div>
  );
}
