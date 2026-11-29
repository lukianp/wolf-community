import { initials } from "../lib/format";

const gradients = [
  "from-violet-500 to-fuchsia-600",
  "from-sky-500 to-indigo-600",
  "from-rose-500 to-orange-500",
  "from-emerald-500 to-teal-600",
  "from-amber-400 to-orange-600",
  "from-pink-500 to-purple-600",
  "from-cyan-400 to-blue-600",
  "from-lime-500 to-emerald-600",
];

const sizes = {
  xs: "h-6 w-6 text-[9px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
  xl: "h-20 w-20 text-2xl",
  "2xl": "h-24 w-24 text-3xl sm:h-28 sm:w-28",
};

function hash(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h;
}

export default function Avatar({
  name,
  src,
  size = "md",
  frame,
  online,
  className = "",
  ring = false,
}: {
  name?: string | null;
  src?: string | null;
  size?: keyof typeof sizes;
  frame?: string | null;
  online?: boolean;
  className?: string;
  ring?: boolean;
}) {
  const label = name ?? "?";
  const gradient = gradients[hash(label) % gradients.length];
  const frameRing =
    frame === "gold"
      ? "ring-2 ring-amber-300/80 ring-offset-2 ring-offset-[#0b0914]"
      : frame === "diamond"
        ? "ring-2 ring-cyan-300/80 ring-offset-2 ring-offset-[#0b0914]"
        : ring
          ? "ring-2 ring-violet-400/60 ring-offset-2 ring-offset-[#0b0914]"
          : "";
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <span
        className={`inline-flex items-center justify-center overflow-hidden rounded-full bg-gradient-to-br font-bold text-white ${gradient} ${sizes[size]} ${frameRing}`}
      >
        {src ? (
          <img src={src} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="select-none">{initials(label)}</span>
        )}
      </span>
      {online !== undefined && (
        <span
          className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#0b0914] ${
            online ? "bg-emerald-400" : "bg-slate-600"
          }`}
          title={online ? "Online" : "Offline"}
        />
      )}
    </span>
  );
}
