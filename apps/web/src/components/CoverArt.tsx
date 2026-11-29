import type { ReactNode } from "react";
import { cover } from "../lib/covers";

export default function CoverArt({
  coverKey,
  className = "",
  children,
  grid = true,
  glow = true,
}: {
  coverKey?: string | null;
  className?: string;
  children?: ReactNode;
  grid?: boolean;
  glow?: boolean;
}) {
  const c = cover(coverKey);
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${c.gradient} ${className}`}>
      {glow && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(120% 90% at 12% 0%, rgba(255,255,255,.32), transparent 55%), radial-gradient(90% 90% at 92% 100%, ${c.glow}, transparent 62%)`,
          }}
        />
      )}
      {grid && <div className="cover-grid pointer-events-none absolute inset-0 opacity-25" />}
      <div className="noise pointer-events-none absolute inset-0" />
      {children}
    </div>
  );
}
