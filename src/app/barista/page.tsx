import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { Suspense } from "react";
import { connection } from "next/server";
import { CafeApp } from "./CafeApp";

// Barista's own brand font, loaded only on this portal.
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-barista" });

export const metadata: Metadata = {
  title: "Barista portal · Student Pass",
  robots: { index: false },
  icons: { icon: "/partners/barista/icon.png", apple: "/partners/barista/icon.png" },
};

// Per-request (dates and the signed-in café account), never prerendered.
async function Live() {
  await connection();
  return <CafeApp />;
}

export default function BaristaPage() {
  return (
    <div className={`brand-barista ${poppins.variable}`}>
      <div className="wrap">
        <section style={{ paddingTop: 28, paddingBottom: 48 }}>
          <Suspense fallback={<p className="muted">Loading…</p>}><Live /></Suspense>
        </section>
      </div>
    </div>
  );
}
