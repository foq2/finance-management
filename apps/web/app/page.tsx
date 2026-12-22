"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getSession } from "../lib/auth";
import { BrandMark } from "../components/icons";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const session = getSession();
    router.replace(session ? "/accounts" : "/login");
  }, [router]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3.5 bg-canvas">
      <BrandMark size={36} />
      <div className="flex items-center gap-2 text-[13px] text-ink-muted">
        <span className="spinner" />
        <span>Loading FinLedger…</span>
      </div>
    </main>
  );
}
