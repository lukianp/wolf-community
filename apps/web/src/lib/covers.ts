export type CoverKey =
  | "aurora"
  | "gold"
  | "sunset"
  | "ocean"
  | "neon"
  | "midnight"
  | "desert"
  | "cyber"
  | "forest"
  | "stadium";

export const COVERS: Record<CoverKey, { gradient: string; glow: string; label: string }> = {
  aurora: {
    gradient: "from-violet-600 via-fuchsia-600 to-indigo-700",
    glow: "rgba(139,92,246,.55)",
    label: "Aurora",
  },
  gold: {
    gradient: "from-amber-300 via-yellow-500 to-orange-600",
    glow: "rgba(245,179,1,.5)",
    label: "Gold",
  },
  sunset: {
    gradient: "from-orange-500 via-rose-500 to-purple-700",
    glow: "rgba(244,63,94,.45)",
    label: "Sunset",
  },
  ocean: {
    gradient: "from-cyan-400 via-blue-600 to-indigo-700",
    glow: "rgba(34,211,238,.45)",
    label: "Ocean",
  },
  neon: {
    gradient: "from-fuchsia-500 via-purple-600 to-cyan-500",
    glow: "rgba(217,70,239,.5)",
    label: "Neon",
  },
  midnight: {
    gradient: "from-slate-800 via-indigo-900 to-purple-900",
    glow: "rgba(99,102,241,.4)",
    label: "Midnight",
  },
  desert: {
    gradient: "from-amber-300 via-orange-500 to-rose-600",
    glow: "rgba(251,146,60,.45)",
    label: "Desert",
  },
  cyber: {
    gradient: "from-emerald-400 via-cyan-500 to-blue-600",
    glow: "rgba(16,185,129,.45)",
    label: "Cyber",
  },
  forest: {
    gradient: "from-emerald-500 via-teal-600 to-cyan-700",
    glow: "rgba(20,184,166,.45)",
    label: "Forest",
  },
  stadium: {
    gradient: "from-lime-500 via-emerald-600 to-teal-700",
    glow: "rgba(132,204,22,.4)",
    label: "Stadium",
  },
};

export const COVER_KEYS = Object.keys(COVERS) as CoverKey[];

export function cover(key?: string | null) {
  return COVERS[(key ?? "aurora") as CoverKey] ?? COVERS.aurora;
}

export function coverGradient(key?: string | null) {
  return cover(key).gradient;
}
