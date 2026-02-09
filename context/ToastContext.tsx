import React, { createContext, useContext, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastInput {
  kind: ToastKind;
  title: string;
  message?: string;
  timeoutMs?: number;
}

interface ToastItem extends ToastInput {
  id: string;
}

interface ToastContextValue {
  pushToast: (t: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const kindStyles: Record<ToastKind, { bar: string; title: string; body: string }> = {
  success: { bar: 'bg-emerald-500', title: 'text-emerald-50', body: 'text-emerald-100/90' },
  error: { bar: 'bg-red-500', title: 'text-red-50', body: 'text-red-100/90' },
  info: { bar: 'bg-blue-500', title: 'text-blue-50', body: 'text-blue-100/90' },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, number>>(new Map());

  const remove = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const handle = timers.current.get(id);
    if (handle) window.clearTimeout(handle);
    timers.current.delete(id);
  };

  const pushToast = (t: ToastInput) => {
    const id = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const item: ToastItem = { ...t, id };
    setToasts((prev) => [item, ...prev].slice(0, 5));
    const timeout = t.timeoutMs ?? 4500;
    const handle = window.setTimeout(() => remove(id), timeout);
    timers.current.set(id, handle);
  };

  const value = useMemo<ToastContextValue>(() => ({ pushToast }), []);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] w-[360px] max-w-[calc(100vw-2rem)] space-y-2">
        {toasts.map((t) => {
          const styles = kindStyles[t.kind];
          return (
            <div
              key={t.id}
              className="relative overflow-hidden border border-slate-900/30 bg-slate-900 text-white shadow-lg rounded-[6px]"
              role="status"
              aria-live="polite"
            >
              <div className={`absolute left-0 top-0 h-full w-1 ${styles.bar}`} />
              <div className="p-3 pl-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className={`text-sm font-semibold ${styles.title} truncate`}>{t.title}</div>
                    {t.message ? (
                      <div className={`mt-0.5 text-xs ${styles.body} line-clamp-2`}>{t.message}</div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(t.id)}
                    className="shrink-0 rounded-[4px] p-1 text-white/80 hover:text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                    aria-label="Fechar alerta"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
};

