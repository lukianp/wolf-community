export default function Spinner({ label, className = "" }: { label?: string; className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 py-10 text-sm text-slate-400 ${className}`}>
      <span className="relative flex h-6 w-6 items-center justify-center">
        <span className="absolute inset-0 rounded-full border-2 border-violet-500/20" />
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-violet-400" />
      </span>
      {label ?? "Loading…"}
    </div>
  );
}

export function PageSpinner() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner label="Loading your pack…" />
    </div>
  );
}
