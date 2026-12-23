"use client";

import { useSession } from "../lib/auth";
import { ClientRedirect } from "../components/ClientRedirect";
import { BrandMark } from "../components/icons";

export default function HomePage() {
  const session = useSession();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3.5 bg-canvas">
      {session !== undefined && (
        <ClientRedirect to={session ? "/accounts" : "/login"} />
      )}
      <BrandMark size={36} />
      <div className="flex items-center gap-2 text-[13.5px] text-ink-muted">
        <span className="spinner" />
        <span>Opening FinLedger…</span>
      </div>
    </main>
  );
}
