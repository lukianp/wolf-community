import React, { createContext, useContext, useCallback, useState } from "react";
import Icon from "./Icon";

type ToastType = "info" | "success" | "error";

interface ToastCtx {
  show: (msg: string, type?: ToastType) => void;
}

const Ctx = createContext<ToastCtx>({ show: () => {} });

const styles: Record<ToastType, { wrap: string; icon: string; iconName: "sparkles" | "check" | "alert" }> = {
  info: {
    wrap: "border-violet-400/30 bg-[#171129]/95 text-slate-100",
    icon: "bg-violet-500/20 text-violet-300",
    iconName: "sparkles",
  },
  success: {
    wrap: "border-emerald-400/30 bg-[#0c1a16]/95 text-emerald-50",
    icon: "bg-emerald-500/20 text-emerald-300",
    iconName: "check",
  },
  error: {
    wrap: "border-rose-400/30 bg-[#1c0d13]/95 text-rose-50",
    icon: "bg-rose-500/20 text-rose-300",
    iconName: "alert",
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; msg: string; type: ToastType }[]>([]);

  const show = useCallback((msg: string, type: ToastType = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[120] flex w-[min(360px,calc(100vw-2.5rem))] flex-col gap-2.5">
        {toasts.map((t) => {
          const s = styles[t.type];
          return (
            <div
              key={t.id}
              className={`pop-in pointer-events-auto flex items-start gap-3 rounded-2xl border px-3.5 py-3 shadow-2xl backdrop-blur-xl ${s.wrap}`}
              role="status"
            >
              <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${s.icon}`}>
                <Icon name={s.iconName} className="h-4 w-4" />
              </span>
              <p className="pt-0.5 text-sm font-medium leading-snug">{t.msg}</p>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx);
}
