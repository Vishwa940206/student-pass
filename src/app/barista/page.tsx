import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CafeApp } from "./CafeApp";

export const metadata: Metadata = { title: "Coffee programme", robots: { index: false } };

// Per-request (dates and the signed-in café account), never prerendered.
async function Live() {
  await connection();
  return <CafeApp />;
}

export default function BaristaPage() {
  return (
    <div className="wrap">
      <section style={{ paddingTop: 40, paddingBottom: 40 }}>
        <Suspense fallback={<p className="muted">Loading…</p>}><Live /></Suspense>
      </section>
    </div>
  );
}
