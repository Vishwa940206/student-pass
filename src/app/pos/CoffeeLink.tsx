"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

/** Shown to the coffee partner's staff: a shortcut to the coffee till. */
export function CoffeeLink() {
  const [ok, setOk] = useState(false);
  useEffect(() => { api("/coffee/till").then(() => setOk(true)).catch(() => {}); }, []);
  if (!ok) return null;
  return (
    <Link href="/barista" className="card" style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, background: "color-mix(in oklab, var(--mint) 22%, var(--surface))" }}>
      <span><b>Coffee Redeem</b><span className="small muted"> · scan students’ free-coffee QR codes</span></span><span aria-hidden="true">→</span>
    </Link>
  );
}
