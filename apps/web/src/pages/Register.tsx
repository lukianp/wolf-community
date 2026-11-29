import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon, { type IconName } from "../components/Icon";
import Logo from "../components/Logo";
import { useToast } from "../components/Toast";
import { request } from "../socket";
import { useAuth } from "../store";
import type { User } from "../lib/types";

const PERKS: { icon: IconName; title: string; text: string }[] = [
  { icon: "mic", title: "A stage with your name on it", text: "Take the mic in public rooms, or open your own and host the night." },
  { icon: "sparkles", title: "1,000 credits to start", text: "Send your first gifts, unlock a charm and get a feel for the economy." },
  { icon: "users", title: "Find your people", text: "Follow hosts, build a contact list and get notified when they go live." },
];

export default function Register() {
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accepted, setAccepted] = useState(true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const setAuth = useAuth((s) => s.setAuth);
  const { show } = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (nickname.trim().length < 2) {
      setErr("Pick a display name with at least 2 characters");
      return;
    }
    if (!email.includes("@")) {
      setErr("Enter a valid email address");
      return;
    }
    if (password.length < 6) {
      setErr("Password must be at least 6 characters");
      return;
    }
    if (password !== confirm) {
      setErr("Passwords do not match");
      return;
    }
    if (!accepted) {
      setErr("Accept the house rules to join");
      return;
    }
    setBusy(true);
    try {
      const res = await request<{ user: User; token: string }>("auth register", {
        nickname: nickname.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      setAuth(res.token, res.user);
      show(`Welcome to the pack, ${res.user.nickname}. 1,000 credits are waiting.`, "success");
      navigate("/discover");
    } catch (e: any) {
      setErr(e.message ?? "Could not create your account");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-[calc(100vh-9rem)] items-stretch gap-6 lg:grid-cols-[0.95fr_1.05fr]">
      <section className="flex items-center justify-center">
        <div className="w-full max-w-md">
          <div className="mb-5 lg:hidden">
            <Logo size="md" />
          </div>
          <p className="eyebrow">Join the pack</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-white">Create your account</h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Already have one?{" "}
            <Link to="/login" className="font-semibold text-violet-300 hover:text-violet-200">
              Sign in
            </Link>
          </p>

          <form onSubmit={submit} className="panel mt-5 space-y-4 p-5 sm:p-6">
            <div>
              <label className="label" htmlFor="nickname">
                Display name
              </label>
              <div className="relative">
                <Icon name="user" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="nickname"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={24}
                  placeholder="How the room will know you"
                  className="input pl-10"
                />
              </div>
              <p className="mt-1 text-right text-[10px] text-slate-600">{nickname.length}/24</p>
            </div>

            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <div className="relative">
                <Icon name="globe" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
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

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6+ characters"
                    className="input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 icon-btn-sm h-7 w-7"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    <Icon name="eye" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="confirm">
                  Confirm
                </label>
                <input
                  id="confirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat it"
                  className={`input ${confirm && confirm !== password ? "border-rose-400/50" : ""}`}
                />
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <span>Password strength</span>
                <span className={password.length >= 10 ? "text-emerald-300" : password.length >= 6 ? "text-amber-300" : "text-slate-600"}>
                  {password.length >= 10 ? "Strong" : password.length >= 6 ? "Good" : "Too short"}
                </span>
              </div>
              <div className="mt-2 flex gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`h-1 flex-1 rounded-full ${
                      password.length >= (i + 1) * 3
                        ? i < 2
                          ? "bg-amber-400"
                          : "bg-emerald-400"
                        : "bg-white/10"
                    }`}
                  />
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/10 accent-violet-500"
              />
              <span className="text-[11px] leading-relaxed text-slate-400">
                I agree to the house rules: be kind, no hate, no spam, and let people finish their song.
              </span>
            </label>

            {err && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2.5 text-xs font-medium text-rose-200">
                <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {err}
              </div>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? "Creating your account…" : "Create account"}
              <Icon name="arrowRight" className="h-4 w-4" />
            </button>

            <p className="text-center text-[10px] leading-relaxed text-slate-600">
              Demo build — accounts live in a local database and no email is sent.
            </p>
          </form>
        </div>
      </section>

      <section className="relative hidden overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0b0814] lg:block">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(800px_420px_at_90%_0%,rgba(192,38,211,.35),transparent_60%),radial-gradient(700px_420px_at_10%_20%,rgba(124,58,237,.35),transparent_60%),radial-gradient(600px_400px_at_50%_120%,rgba(245,179,1,.16),transparent_60%)]" />
        <div className="cover-grid pointer-events-none absolute inset-0 opacity-[0.12]" />
        <div className="relative flex h-full flex-col justify-between p-9">
          <Logo size="lg" />

          <div>
            <span className="badge-vip">
              <Icon name="gift" className="h-3 w-3" />
              1,000 credits on the house
            </span>
            <h2 className="mt-4 max-w-md font-display text-4xl font-semibold leading-[1.05] tracking-tight text-white">
              Every room starts
              <br />
              <span className="text-gradient">with a voice.</span>
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              Make an account, pick a name and walk into a room. You can listen first — nobody is going to make you
              take the mic before you are ready.
            </p>

            <div className="mt-7 space-y-3">
              {PERKS.map((p) => (
                <div key={p.title} className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/15 text-violet-300">
                    <Icon name={p.icon} className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{p.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">{p.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-slate-600">
            No credit card. No real audio. Just a very good demo of a voice community.
          </p>
        </div>
      </section>
    </div>
  );
}
