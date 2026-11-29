export const CATEGORIES = [
  { id: "all", label: "All rooms", icon: "✨" },
  { id: "music", label: "Music", icon: "🎵" },
  { id: "talkshow", label: "Talk", icon: "🎙️" },
  { id: "gaming", label: "Gaming", icon: "🎮" },
  { id: "sports", label: "Sports", icon: "⚽" },
  { id: "tech", label: "Tech", icon: "🧪" },
  { id: "other", label: "Other", icon: "🌍" },
];

export function categoryMeta(id?: string | null) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

export function formatNumber(n?: number | null) {
  if (n === null || n === undefined || Number.isNaN(n)) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

export function formatCredits(n?: number | null) {
  return formatNumber(n ?? 0);
}

export function timeAgo(iso?: string | null) {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(1, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function countdown(iso?: string | null) {
  if (!iso) return { live: false, text: "TBA" };
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return { live: false, text: "TBA" };
  const diff = then - Date.now();
  if (diff <= 0) return { live: true, text: "Live now" };
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return { live: false, text: `in ${minutes}m` };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { live: false, text: `in ${hours}h ${minutes % 60}m` };
  const days = Math.floor(hours / 24);
  return { live: false, text: `in ${days}d ${hours % 24}h` };
}

export function initials(name?: string | null) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function levelFromRep(rep: number) {
  return Math.max(1, Math.floor(rep / 1000) + 1);
}

export function nextLevelAt(rep: number) {
  return (Math.floor(rep / 1000) + 1) * 1000;
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function pluralize(n: number, one: string, many?: string) {
  return `${n} ${n === 1 ? one : many ?? `${one}s`}`;
}

export function joinUrl(path: string) {
  return `${window.location.origin}${path.startsWith("/") ? path : `/${path}`}`;
}
