"use client";

import type { ToastItem } from "../lib/use-toasts";
import { AlertCircleIcon, CheckIcon, CloseIcon } from "./icons";

interface ToastListProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function ToastList({ toasts, onDismiss }: ToastListProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-80 flex max-w-[360px] flex-col gap-2 sm:bottom-5 sm:right-5"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.tone === "error" ? "alert" : undefined}
          className={`flex animate-slide-up items-center justify-between gap-2.5 rounded-[10px] px-3.5 py-2.5 text-[13px] font-medium text-white shadow-[var(--shadow-md)] ${
            toast.tone === "error" ? "bg-danger" : "bg-dark"
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.tone === "error" ? (
              <AlertCircleIcon size={15} className="shrink-0" />
            ) : (
              <CheckIcon size={15} className="shrink-0" />
            )}
            <span>{toast.message}</span>
          </span>
          <button
            type="button"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-white/70 transition-colors hover:bg-white/12 hover:text-white"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
          >
            <CloseIcon size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
