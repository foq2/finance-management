"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";

interface ClientRedirectProps {
  to: string;
}

/**
 * Triggers a client-side `router.replace` on mount via a ref callback,
 * keeping navigation out of the render phase.
 */
export function ClientRedirect({ to }: ClientRedirectProps) {
  const router = useRouter();
  const redirectedToRef = useRef<string | null>(null);

  return (
    <span
      hidden
      aria-hidden="true"
      ref={(node) => {
        if (!node || redirectedToRef.current === to) return;
        redirectedToRef.current = to;
        queueMicrotask(() => {
          router.replace(to);
        });
      }}
    />
  );
}
