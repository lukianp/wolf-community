import Icon from "./Icon";

export default function Logo({ compact = false, size = "md" }: { compact?: boolean; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "h-12 w-12 rounded-2xl" : size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-xl";
  const mark = size === "lg" ? "h-6 w-6" : size === "sm" ? "h-4 w-4" : "h-5 w-5";
  const word = size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-[17px]";
  return (
    <span className="flex items-center gap-2.5">
      <span
        className={`relative flex ${box} items-center justify-center overflow-hidden bg-gradient-to-br from-violet-500 via-fuchsia-500 to-amber-400 shadow-glow`}
      >
        <span className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent" />
        <Icon name="activity" className={`relative ${mark} text-white`} strokeWidth={2.2} />
      </span>
      {!compact && (
        <span>
          <span className={`block font-display ${word} font-bold leading-none tracking-[0.2em] text-white`}>HOWL</span>
          <span className="mt-1 block text-[8px] font-bold uppercase leading-none tracking-[0.28em] text-violet-300/70">
            voice communities
          </span>
        </span>
      )}
    </span>
  );
}
