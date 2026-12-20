"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

interface ToastState {
  pesan: string;
  warn: boolean;
  key: number;
}

interface ToastContextValue {
  showToast: (pesan: string, isWarn?: boolean) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((pesan: string, isWarn = false) => {
    setToast({ pesan, warn: isWarn, key: Date.now() });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-label="Notifikasi"
        className="fixed bottom-5 right-5 z-50"
      >
        {toast && (
          <div
            key={toast.key}
            role="status"
            aria-live="polite"
            className="bg-surface-container-high text-white px-4 py-3 rounded-lg shadow-2xl border border-primary-soft/30 flex items-center gap-2.5 text-body-sm font-semibold"
          >
            <i
              className={`fa-solid ${
                toast.warn
                  ? "fa-triangle-exclamation text-warning"
                  : "fa-circle-check text-success"
              }`}
            ></i>
            <span>{toast.pesan}</span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast harus dipakai di dalam ToastProvider");
  return ctx;
}
