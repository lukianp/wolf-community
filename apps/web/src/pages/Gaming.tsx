import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import Icon, { type IconName } from "../components/Icon";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import Spinner from "../components/Spinner";
import { useToast } from "../components/Toast";
import { formatNumber } from "../lib/format";
import { request } from "../socket";
import { useAuth } from "../store";
import type { Experience, LeaderboardRow } from "../lib/types";

const ACCENTS: Record<string, { card: string; glow: string; text: string }> = {
  amber: { card: "from-amber-400/25 via-orange-500/10 to-transparent", glow: "bg-amber-400/20", text: "text-amber-300" },
  rose: { card: "from-rose-500/25 via-pink-500/10 to-transparent", glow: "bg-rose-500/20", text: "text-rose-300" },
  sky: { card: "from-sky-400/25 via-blue-500/10 to-transparent", glow: "bg-sky-400/20", text: "text-sky-300" },
  emerald: { card: "from-emerald-400/25 via-teal-500/10 to-transparent", glow: "bg-emerald-400/20", text: "text-emerald-300" },
  violet: { card: "from-violet-500/25 via-fuchsia-500/10 to-transparent", glow: "bg-violet-500/20", text: "text-violet-300" },
};

const TABLE_CHAT = [
  { name: "Luna", text: "who is on the board tonight?" },
  { name: "Omar", text: "first game is mine, I can feel it" },
  { name: "Sara", text: "the prize is 500 credits, be serious" },
  { name: "Kareem", text: "voice room after? same table" },
];

export default function Gaming() {
  const { user } = useAuth();
  const { show } = useToast();
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [leaders, setLeaders] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Experience | null>(null);
  const [phase, setPhase] = useState<"intro" | "connecting" | "table">("intro");
  const [chat, setChat] = useState(TABLE_CHAT.slice(0, 2));
  const [draft, setDraft] = useState("");

  useEffect(() => {
    Promise.all([
      request<Experience[]>("experience build list"),
      request<LeaderboardRow[]>("leaderboard top", { metric: "reputation" }).catch(() => []),
    ])
      .then(([list, board]) => {
        setExperiences(list);
        setLeaders(board.slice(0, 3));
      })
      .catch((e) => show(e.message ?? "Could not load the arcade", "error"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase !== "connecting" || !selected) return;
    const timer = setTimeout(() => {
      setPhase("table");
      show(`${selected.displayName} table is ready. Demo runtime — no real game engine.`, "success");
    }, 1400);
    return () => clearTimeout(timer);
  }, [phase, selected, show]);

  async function launch(exp: Experience) {
    if (!user) {
      show("Sign in to join a table", "info");
      return;
    }
    setSelected(exp);
    setPhase("connecting");
    setChat(TABLE_CHAT.slice(0, 2));
    try {
      await request("experience build", { experienceId: exp.id, buildType: "release", contextType: "global" });
    } catch (e: any) {
      show(e.message ?? "Could not open the table", "error");
      setSelected(null);
      setPhase("intro");
    }
  }

  function close() {
    setSelected(null);
    setPhase("intro");
    setDraft("");
  }

  function sendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !user) return;
    setChat((prev) => [...prev, { name: user.nickname, text: draft.trim().slice(0, 140) }]);
    setDraft("");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Play between songs"
        title="Gaming"
        subtitle="A table for every mood. Jump in with the room, keep the voice chat open and let the scoreboard do the talking."
        actions={
          <Link to="/discover" className="btn-ghost btn-sm">
            <Icon name="compass" className="h-3.5 w-3.5" />
            Find a game room
          </Link>
        }
      />

      <section className="relative overflow-hidden rounded-3xl border border-emerald-400/20 bg-[#07110f] p-6 sm:p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(700px_340px_at_8%_-10%,rgba(16,185,129,.28),transparent_60%),radial-gradient(600px_320px_at_92%_20%,rgba(34,211,238,.2),transparent_60%),radial-gradient(500px_300px_at_50%_120%,rgba(124,58,237,.2),transparent_60%)]" />
        <div className="cover-grid pointer-events-none absolute inset-0 opacity-[0.1]" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Tables open
            </span>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.05] tracking-tight text-white sm:text-4xl">
              The arcade is a room,
              <br />
              <span className="text-gradient">not a menu.</span>
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300/80">
              Every game opens with voice. Play a round, roast your friends, send the winner a gift and slide back into
              the music room. The prize pool is real credits.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {experiences.slice(0, 3).map((exp) => (
                <button key={exp.id} onClick={() => launch(exp)} className="btn-primary btn-sm">
                  <span>{exp.icon}</span>
                  {exp.displayName}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-black/25 px-4 py-4 backdrop-blur">
            {[
              { label: "Tables", value: String(experiences.length) },
              { label: "Prize pool", value: "2.5k" },
              { label: "Players", value: formatNumber(leaders.reduce((s, l) => s + l.level, 0) * 7) },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <p className="font-display text-xl font-bold text-white">{s.value}</p>
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between gap-3">
          <PageHeader eyebrow="Tables" title="Pick a game" subtitle="Two to eight players. Voice stays on, the table stays open." />
          <span className="hidden text-[11px] font-medium text-slate-500 sm:block">Demo runtimes · no install</span>
        </div>

        {loading ? (
          <Spinner label="Setting up the tables…" />
        ) : experiences.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon="gamepad" title="The arcade is empty" description="No tables configured yet. Check back after the next update." />
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {experiences.map((exp) => {
              const accent = ACCENTS[exp.accent] ?? ACCENTS.violet;
              return (
                <div key={exp.id} className={`panel panel-hover relative overflow-hidden bg-gradient-to-br ${accent.card} p-5`}>
                  <div className={`pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full blur-3xl ${accent.glow}`} />
                  <div className="relative flex items-start justify-between gap-3">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-black/25 text-3xl shadow-lg">
                      {exp.icon}
                    </span>
                    <span className="rounded-full border border-white/15 bg-black/25 px-2.5 py-0.5 text-[10px] font-bold text-white/80">
                      {exp.players} players
                    </span>
                  </div>
                  <h3 className="relative mt-3 font-display text-xl font-semibold text-white">{exp.displayName}</h3>
                  <p className="relative mt-1 text-xs leading-relaxed text-slate-300/80">{exp.description}</p>
                  <div className="relative mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                    <span className={`flex items-center gap-1.5 text-[11px] font-bold ${accent.text}`}>
                      <Icon name="trophy" className="h-3.5 w-3.5" />
                      {exp.prize}
                    </span>
                    <button onClick={() => launch(exp)} className="btn-primary btn-sm">
                      <Icon name="play" className="h-3.5 w-3.5" />
                      Take a seat
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="panel p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
              <Icon name="trophy" className="h-4 w-4 text-amber-300" />
              Season leaders
            </h3>
            <Link to="/leaderboard" className="text-[10px] font-semibold text-violet-300 hover:text-violet-200">
              Full board
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {leaders.map((row, i) => (
              <Link
                key={row.userId}
                to={`/u/${row.userId}`}
                className={`rounded-2xl border p-4 text-center transition hover:border-white/20 ${
                  i === 0 ? "border-amber-300/30 bg-amber-400/[0.07]" : "border-white/[0.07] bg-white/[0.02]"
                }`}
              >
                <span className="text-xl">{["🥇", "🥈", "🥉"][i]}</span>
                <div className="mt-2 flex justify-center">
                  <Avatar name={row.nickname} frame={row.equippedFrame} size="md" />
                </div>
                <p className="mt-2 truncate text-xs font-semibold text-white">{row.nickname}</p>
                <p className="text-[10px] text-slate-500">{formatNumber(row.value)} rep</p>
              </Link>
            ))}
            {leaders.length === 0 && (
              <p className="col-span-3 py-4 text-center text-xs text-slate-500">No season data yet.</p>
            )}
          </div>
        </section>

        <section className="panel p-5">
          <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
            <Icon name="zap" className="h-4 w-4 text-sky-300" />
            House rules
          </h3>
          <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-slate-400">
            <li className="flex gap-2">
              <span className="font-bold text-emerald-300">1.</span> Voice stays on. The table is a room, not a silo.
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-emerald-300">2.</span> Winner takes the prize; everyone can send a gift.
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-emerald-300">3.</span> No rage-quitting before the rematch. It is tradition.
            </li>
          </ul>
          <p className="mt-3 border-t border-white/[0.06] pt-2 text-[10px] leading-relaxed text-slate-600">
            The games are demo runtimes: the lobby, chat and prize flow are live, the board engine is not bundled.
          </p>
        </section>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={close}
        title={selected ? `${selected.icon} ${selected.displayName}` : "Table"}
        description={
          phase === "table"
            ? "Demo table — chat is local to this session. The real runtime would boot here."
            : "Voice on. Prize on the line. Take a seat."
        }
        size="lg"
        footer={
          phase === "table" ? (
            <>
              <span className="mr-auto flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Table live
              </span>
              <button onClick={close} className="btn-ghost">
                Leave table
              </button>
              <button
                onClick={() => {
                  show("Rematch queued — demo only.", "info");
                  setPhase("connecting");
                }}
                className="btn-primary"
              >
                <Icon name="refresh" className="h-4 w-4" />
                Rematch
              </button>
            </>
          ) : (
            <>
              <button onClick={close} className="btn-ghost">
                Cancel
              </button>
              <button
                onClick={() => selected && launch(selected)}
                disabled={phase === "connecting"}
                className="btn-primary"
              >
                {phase === "connecting" ? "Seating…" : "Sit down"}
              </button>
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { label: "Players", value: selected.players },
                { label: "Prize", value: selected.prize },
                { label: "Mode", value: "Voice" },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-center">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-600">{s.label}</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">{s.value}</p>
                </div>
              ))}
            </div>

            {phase === "connecting" ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.02] py-12">
                <span className="relative flex h-14 w-14 items-center justify-center">
                  <span className="absolute inset-0 rounded-full border-2 border-emerald-500/20" />
                  <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-emerald-400" />
                  <span className="text-xl">{selected.icon}</span>
                </span>
                <p className="mt-4 text-sm font-semibold text-white">Finding your table…</p>
                <p className="mt-1 text-[11px] text-slate-500">Matching you with players in your rooms.</p>
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.06] p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-emerald-200">Table 4 · {selected.displayName}</p>
                    <span className="text-[10px] font-bold text-emerald-300">4/6 seats</span>
                  </div>
                  <div className="mt-3 flex -space-x-2">
                    {["Luna", "Omar", "Sara", user?.nickname ?? "You", "Kareem"].map((n, i) => (
                      <Avatar
                        key={`${n}-${i}`}
                        name={n}
                        size="sm"
                        frame={i === 0 ? "gold" : i === 3 ? "diamond" : null}
                        className="ring-2 ring-[#0b0914]"
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-[10px] text-emerald-200/60">
                    You are seated next to {user?.nickname ? "the host" : "the door"}. The table starts when everyone is ready.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02]">
                  <div className="border-b border-white/[0.06] px-3.5 py-2.5">
                    <p className="flex items-center gap-2 text-[11px] font-semibold text-slate-300">
                      <Icon name="message" className="h-3.5 w-3.5 text-violet-300" />
                      Table chat
                    </p>
                  </div>
                  <div className="max-h-44 space-y-2 overflow-y-auto px-3.5 py-3">
                    {chat.map((line, i) => (
                      <div key={`${line.name}-${i}`} className="flex items-start gap-2 text-[11px]">
                        <Avatar name={line.name} size="xs" />
                        <p className="leading-relaxed text-slate-400">
                          <span className="font-semibold text-white">{line.name}</span>{" "}
                          {line.text}
                        </p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={sendChat} className="flex items-center gap-2 border-t border-white/[0.06] px-3 py-2">
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Say something to the table…"
                      maxLength={140}
                      className="input h-9 flex-1 border-0 bg-transparent px-1 text-xs focus:ring-0"
                    />
                    <button type="submit" className="icon-btn-sm text-violet-300" aria-label="Send">
                      <Icon name="send" className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
