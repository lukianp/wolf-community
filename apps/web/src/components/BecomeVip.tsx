import { useState } from "react";
import { request } from "../socket";
import { useAuth } from "../store";

export default function BecomeVip() {
  const user = useAuth((s) => s.user);
  const setAuth = useAuth((s) => s.setAuth);
  const token = useAuth((s) => s.token);
  const [loading, setLoading] = useState(false);
  if (!user || user.vipTier !== "free") return null;

  async function upgrade() {
    setLoading(true);
    try {
      const u = await request("user upgrade vip");
      if (token) setAuth(token, u);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button onClick={upgrade} disabled={loading} className="bg-yellow-400 text-yellow-900 px-3 py-1 rounded text-sm font-bold">
      {loading ? "…" : "Become VIP (demo)"}
    </button>
  );
}
