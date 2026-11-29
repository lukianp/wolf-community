import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Shell from "./components/Shell";
import { connectSocket, request } from "./socket";
import { useAuth } from "./store";
import { useI18n } from "./i18n";
import type { User } from "./lib/types";
import Discover from "./pages/Discover";
import Channel from "./pages/Channel";
import CreateChannel from "./pages/CreateChannel";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Missions from "./pages/Missions";
import Store from "./pages/Store";
import Profile from "./pages/Profile";
import Leaderboard from "./pages/Leaderboard";
import Events from "./pages/Events";
import Gaming from "./pages/Gaming";
import Contacts from "./pages/Contacts";
import Admin from "./pages/Admin";
import Charms from "./pages/Charms";
import StarGifts from "./pages/StarGifts";
import Vip from "./pages/Vip";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo?.({ top: 0, behavior: "auto" });
  }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-20 text-center">
      <p className="font-display text-6xl font-bold text-gradient">404</p>
      <h1 className="mt-3 font-display text-2xl font-semibold text-white">This trail goes quiet</h1>
      <p className="mt-2 text-sm text-slate-400">The page you followed does not exist — but the pack is still here.</p>
      <a href="/discover" className="btn-primary mt-6">
        Back to discover
      </a>
    </div>
  );
}

export default function App() {
  const token = useAuth((s) => s.token);
  const setUser = useAuth((s) => s.setUser);
  const { dir, lang } = useI18n();

  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = lang;
  }, [dir, lang]);

  useEffect(() => {
    const socket = connectSocket(token ?? undefined);
    if (!token) {
      setUser(null);
      return;
    }
    let alive = true;
    const hydrate = () => {
      request<User>("user get")
        .then((u) => {
          if (alive) setUser(u);
        })
        .catch(() => {
          /* keep the stored session; a transient API hiccup should not sign the user out */
        });
    };
    if (socket.connected) hydrate();
    else socket.once("connect", hydrate);
    return () => {
      alive = false;
      socket.off("connect", hydrate);
    };
  }, [token, setUser]);

  return (
    <div dir={dir}>
      <ScrollToTop />
      <Routes>
        <Route element={<Shell />}>
          <Route path="/" element={<Navigate to="/discover" replace />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/g/:id" element={<Channel />} />
          <Route path="/create" element={<CreateChannel />} />
          <Route path="/missions" element={<Missions />} />
          <Route path="/store" element={<Store />} />
          <Route path="/events" element={<Events />} />
          <Route path="/gaming" element={<Gaming />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/charms" element={<Charms />} />
          <Route path="/stars" element={<StarGifts />} />
          <Route path="/wolfstars" element={<Navigate to="/stars" replace />} />
          <Route path="/vip" element={<Vip />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/u/:id" element={<Profile />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </div>
  );
}
