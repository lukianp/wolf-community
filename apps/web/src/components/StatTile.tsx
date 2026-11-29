import type { ReactNode } from "react";
import Icon, { type IconName } from "./Icon";

export default function StatTile({
  icon,
  label,
  value,
  hint,
  accent = "violet",
}: {
  icon: IconName;
  label: string;
  value: ReactNode;
  hint?: string;
  accent?: "violet" | "gold" | "emerald" | "sky" | "rose";
}) {
  const accents: Record<string, string> = {
    violet: "text-violet-300 bg-violet-500/10 border-violet-400/20",
    gold: "text-amber-300 bg-amber-400/10 border-amber-400/20",
    emerald: "text-emerald-300 bg-emerald-500/10 border-emerald-400/20",
    sky: "text-sky-300 bg-sky-500/10 border-sky-400/20",
    rose: "text-rose-300 bg-rose-500/10 border-rose-400/20",
  };
  return (
    <div className="stat-tile">
      <div className="flex items-center justify-between gap-3">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${accents[accent]}`}>
          <Icon name={icon} className="h-4 w-4" />
        </span>
        {hint && <span className="text-[11px] font-medium text-slate-500">{hint}</span>}
      </div>
      <p className="mt-3 font-display text-2xl font-semibold tracking-tight text-white">{value}</p>
      <p className="mt-0.5 text-xs font-medium text-slate-400">{label}</p>
    </div>
  );
}
