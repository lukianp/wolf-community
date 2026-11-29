import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Avatar from "../components/Avatar";
import Icon from "../components/Icon";
import Logo from "../components/Logo";
import { useToast } from "../components/Toast";
import { request } from "../socket";
import { useAuth } from "../store";
import type { User } from "../lib/types";

const DEMOS = [
  { email: "alice@wolf.local", label: "Alice", role: "Free member", frame: null, accent: "border-white/15 bg-white/[0.04]" },
  { email: "vip@wolf.local", label: "VIP member", role: "Gold lounge access", frame: "gold", accent: "border-amber-300/30 bg-amber-400/10" },
  { email: "premium@wolf.local", label: "Premium", role: "Every perk unlocked", frame: "diamond", accent: "border-pink-400/30 bg-pink-500/10" },
];

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const navigate = useNavigate();
  const setAuth = useAuth((s) => s.setAuth);
  const current = useAuth((s) => s.user);
  const { show } = useToast();

  async function signIn(nextEmail: string, nextPassword: string) {
    setErr("");
    setBusy(nextEmail);
    try {
      const res = await request<{ user: User; token: string }>("auth login", {
        email: nextEmail.trim().toLowerCase(),
        password: nextPassword,
      });
      setAuth(res.token, res.user);
      show(`Welcome back, ${res.user.nickname}.`, "success");
      navigate("/discover");
    } catch (e: any) {
      setErr(e.message ?? "Could not sign in");
    } finally {
      setBusy("");
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErr("Enter your email and password");
      return;
    }
    signIn(email, password);
  }

  return (
    <div className="grid min-h-[calc(100vh-9rem)] items-stretch gap-6 lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0b0814] lg:block">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(800px_420px_at_10%_0%,rgba(124,58,237,.4),transparent_60%),radial-gradient(700px_420px_at_90%_20%,rgba(192,38,211,.25),transparent_60%),radial-gradient(600px_400px_at_50%_120%,rgba(245,179,1,.14),transparent_60%)]" />
        <div className="cover-grid pointer-events-none absolute inset-0 opacity-[0.12]" />
        <div className="relative flex h-full flex-col justify-between p-9">
          <Logo size="lg" />

          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-violet-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Rooms are live right now
            </span>
            <h1 className="mt-5 max-w-md font-display text-4xl font-semibold leading-[1.04] tracking-tight text-white">
              The room is already talking.
              <br />
              <span className="text-gradient">Step inside.</span>
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              Music rooms, late-night talks and a stage that opens when you take the mic. Sign in and find the people
              you have been looking for.
            </p>

            <div className="mt-7 flex items-center gap-3">
              <div className="flex -space-x-2">
                {["Luna", "Omar", "Sara", "Kareem"].map((name, i) => (
                  <Avatar
                    key={name}
                    name={name}
                    size="sm"
                    frame={i === 0 ? "gold" : i === 2 ? "diamond" : null}
                    className="ring-2 ring-[#0b0814]"
                  />
                ))}
              </div>
              <p className="text-[11px] font-medium text-slate-400">
                <span className="font-bold text-white">42</span> people in the pack today
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/25 p-4 backdrop-blur">
            <div className="flex items-center gap-1 text-amber-300">
              {[0, 1, 2, 3, 4].map((i) => (
                <Icon key={i} name="star" className="h-3 w-3" />
              ))}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              “I came for one music room and stayed for the people. The mic queue is the only queue I have ever enjoyed.”
            </p>
            <p className="mt-2 text-[11px] font-semibold text-slate-500">Layla · music room regular</p>
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center">
        <div className="w-full max-w-md">
          <div className="mb-5 lg:hidden">
            <Logo size="md" />
          </div>

          {current ? (
            <div className="panel p-6 text-center">
              <Avatar name={current.nickname} src={current.avatarUrl} frame={current.equippedFrame} size="xl" className="mx-auto" />
              <h1 className="mt-4 font-display text-xl font-semibold text-white">You're already signed in</h1>
              <p className="mt-1 text-sm text-slate-400">Signed in as {current.nickname}.</p>
              <div className="mt-5 flex justify-center gap-2">
                <Link to="/discover" className="btn-primary">
                  Back to discover
                </Link>
                <button
                  onClick={() => {
                    useAuth.getState().logout();
                    setErr("");
                  }}
                  className="btn-ghost"
                >
                  Log out
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="eyebrow">Welcome back</p>
              <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-white">Sign in to the pack</h1>
              <p className="mt-1.5 text-sm text-slate-400">
                New here?{" "}
                <Link to="/register" className="font-semibold text-violet-300 hover:text-violet-200">
                  Create an account
                </Link>
              </p>

              <form onSubmit={submit} className="panel mt-5 space-y-4 p-5 sm:p-6">
                <div>
                  <label className="label" htmlFor="email">
                    Email
                  </label>
                  <div className="relative">
                    <Icon name="user" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="input pl-10"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="label" htmlFor="password">
                      Password
                    </label>
                    <span className="mb-1.5 text-[10px] font-medium text-slate-600">Demo password: password123</span>
                  </div>
                  <div className="relative">
                    <Icon name="lock" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="input px-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 icon-btn-sm h-7 w-7"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      <Icon name="eye" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {err && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-200">
                    <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {err}
                  </div>
                )}

                <button type="submit" disabled={Boolean(busy)} className="btn-primary w-full">
                  {busy && busy === email ? "Signing in…" : "Sign in"}
                  <Icon name="arrowRight" className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-3">
                  <span className="h-px flex-1 bg-white/[0.07]" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">or use a demo account</span>
                  <span className="h-px flex-1 bg-white/[0.07]" />
                </div>

                <div className="grid gap-2">
                  {DEMOS.map((demo) => (
                    <button
                      key={demo.email}
                      type="button"
                      onClick={() => {
                        setEmail(demo.email);
                        setPassword("password123");
                        signIn(demo.email, "password123");
                      }}
                      disabled={Boolean(busy)}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition hover:border-white/25 ${demo.accent}`}
                    >
                      <Avatar name={demo.label} size="sm" frame={demo.frame} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-white">{demo.label}</span>
                        <span className="block text-[10px] text-slate-400">{demo.role}</span>
                      </span>
                      <span className="text-[10px] font-medium text-slate-500">
                        {busy === demo.email ? "Signing in…" : demo.email.split("@")[0]}
                      </span>
                      <Icon name="arrowRight" className="h-3.5 w-3.5 text-slate-500" />
                    </button>
                  ))}
                </div>
              </form>

              <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-600">
                Demo build — no real payment, no real voice audio. Everything else is yours to explore.
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
