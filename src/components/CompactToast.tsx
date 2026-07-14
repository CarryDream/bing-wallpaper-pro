import { Spinner } from "@heroui/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

type ToastKind = "loading" | "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface CompactToastApi {
  loading: (message: string) => number;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  close: (id: number) => void;
}

const CompactToastContext = createContext<CompactToastApi | null>(null);

let idSeq = 1;

export function CompactToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef<Map<number, number>>(new Map());

  const close = useCallback((id: number) => {
    const t = timers.current.get(id);
    if (t) {
      window.clearTimeout(t);
      timers.current.delete(id);
    }
    setItems((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string, autoMs?: number) => {
      const id = idSeq++;
      setItems((prev) => {
        // loading 只保留一个
        const base =
          kind === "loading" ? prev.filter((x) => x.kind !== "loading") : prev;
        return [...base.slice(-2), { id, kind, message }];
      });
      if (autoMs && autoMs > 0) {
        const t = window.setTimeout(() => close(id), autoMs);
        timers.current.set(id, t);
      }
      return id;
    },
    [close],
  );

  const api = useMemo<CompactToastApi>(
    () => ({
      loading: (message) => push("loading", message, 0),
      success: (message) => {
        // 关掉 loading
        setItems((prev) => prev.filter((x) => x.kind !== "loading"));
        push("success", message, 2200);
      },
      error: (message) => {
        setItems((prev) => prev.filter((x) => x.kind !== "loading"));
        push("error", message, 2800);
      },
      info: (message) => push("info", message, 2200),
      close,
    }),
    [push, close],
  );

  useEffect(() => {
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current.clear();
    };
  }, []);

  return (
    <CompactToastContext.Provider value={api}>
      {children}
      <div className="compact-toast-stack" aria-live="polite">
        {items.map((item) => (
          <div
            key={item.id}
            className={`compact-toast compact-toast--${item.kind}`}
            role="status"
          >
            {item.kind === "loading" ? (
              <Spinner size="sm" color="current" />
            ) : item.kind === "success" ? (
              <span className="compact-toast-icon" aria-hidden>
                ✓
              </span>
            ) : item.kind === "error" ? (
              <span className="compact-toast-icon" aria-hidden>
                !
              </span>
            ) : null}
            <span className="compact-toast-text">{item.message}</span>
          </div>
        ))}
      </div>
    </CompactToastContext.Provider>
  );
}

export function useCompactToast(): CompactToastApi {
  const ctx = useContext(CompactToastContext);
  if (!ctx) {
    throw new Error("useCompactToast must be used within CompactToastProvider");
  }
  return ctx;
}
