"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from "lucide-react";
import { cx } from "./cx";

export type ToastVariant = "default" | "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

interface ToastContextValue {
  toasts: ToastItem[];
  toast: (item: Omit<ToastItem, "id">) => void;
  dismiss: (id: string) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    return {
      toasts: [] as ToastItem[],
      toast: () => {},
      dismiss: () => {},
    };
  }
  return ctx;
}

const variantIcons: Record<ToastVariant, React.ReactNode> = {
  default: <Info className="h-4 w-4 text-[#6F6C66]" />,
  success: <CheckCircle2 className="h-4 w-4 text-[#2F6B4F]" />,
  error: <AlertCircle className="h-4 w-4 text-[#F43F5E]" />,
  warning: <AlertTriangle className="h-4 w-4 text-[#8A6217]" />,
  info: <Info className="h-4 w-4 text-sky-500" />,
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  const dismiss = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = React.useCallback(
    (item: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const next: ToastItem = { id, variant: "default", duration: 3800, ...item };
      setToasts((prev) => [...prev.slice(-3), next]);
      if (next.duration && next.duration > 0) {
        window.setTimeout(() => dismiss(id), next.duration);
      }
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toasts, toast, dismiss }}>
      {children}
      <div
        className="pointer-events-none fixed right-4 bottom-20 z-[60] flex w-full max-w-sm flex-col gap-2 lg:bottom-4"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <ToastCard key={t.id} item={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function ToastCard({
  item,
  onDismiss,
  className,
}: {
  item: ToastItem;
  onDismiss?: () => void;
  className?: string;
}) {
  const variant = item.variant ?? "default";
  return (
    <div
      className={cx(
        "pointer-events-auto flex items-start gap-3 rounded-xl border border-[#E6E4E0] bg-white p-3.5 shadow-lg",
        className
      )}
      role="status"
    >
      <span className="mt-0.5 shrink-0">{variantIcons[variant]}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[#0F0F0E]">{item.title}</p>
        {item.description && (
          <p className="mt-0.5 text-xs text-[#6F6C66]">{item.description}</p>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-md p-1 text-[#6F6C66] transition-colors hover:bg-slate-100 hover:text-[#0F0F0E] cursor-pointer"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export const Toast = ToastCard;
