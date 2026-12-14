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
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "14px",
        background: "var(--bg-canvas)",
      }}
    >
      <BrandMark size={36} />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          fontSize: "13px",
          color: "var(--text-muted)",
        }}
      >
        <span className="spinner" />
        <span>Loading FinLedger…</span>
      </div>
    </main>
  );
}
