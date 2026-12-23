"use client";

import { useRef, type ReactNode } from "react";

interface DialogShellProps {
  open: boolean;
  onClose: () => void;
  canClose?: boolean;
  labelledBy: string;
  variant?: "modal" | "drawer";
  maxWidthClass?: string;
  children: ReactNode;
}

export function DialogShell({
  open,
  onClose,
  canClose = true,
  labelledBy,
  variant = "modal",
  maxWidthClass = "max-w-[480px]",
  children,
}: DialogShellProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const canCloseRef = useRef(canClose);
  canCloseRef.current = canClose;

  if (!open) return null;

  function attachDialogBehavior(panel: HTMLDivElement | null) {
    if (!panel) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const frameId = window.requestAnimationFrame(() => {
      if (!panel.contains(document.activeElement)) {
        panel.focus({ preventScroll: true });
      }
    });

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && canCloseRef.current) {
        e.preventDefault();
        onCloseRef.current();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocus?.focus();
    };
  }

  if (variant === "drawer") {
    return (
      <div
        className="fixed inset-0 z-55 flex animate-fade-in justify-end bg-[#141918]/40 backdrop-blur-[1.5px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onClick={(e) => {
          if (e.target === e.currentTarget && canClose) onClose();
        }}
      >
        <div
          ref={attachDialogBehavior}
          tabIndex={-1}
          className={`flex h-full w-full ${maxWidthClass} animate-slide-in-right flex-col border-l border-border-subtle bg-surface shadow-[var(--shadow-lg)] outline-none`}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-60 flex animate-fade-in items-center justify-center bg-[#141918]/45 p-4 backdrop-blur-[1.5px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onClick={(e) => {
        if (e.target === e.currentTarget && canClose) onClose();
      }}
    >
      <div
        ref={attachDialogBehavior}
        tabIndex={-1}
        className={`max-h-[90vh] w-full ${maxWidthClass} animate-slide-up overflow-y-auto rounded-[16px] border border-border-subtle bg-surface shadow-[var(--shadow-lg)] outline-none`}
      >
        {children}
      </div>
    </div>
  );
}
