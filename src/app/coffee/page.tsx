import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { CoffeeRedeem } from "./CoffeeRedeem";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-barista" });

export const metadata: Metadata = { title: "Coffee Redeem · Barista", icons: { icon: "/partners/barista/icon.png", apple: "/partners/barista/icon.png" } };

export default function CoffeePage() {
  return (
    <div className={`brand-barista ${poppins.variable}`}>
      <div className="wrap">
        <section style={{ paddingTop: 24, paddingBottom: 48 }}>
          <CoffeeRedeem />
        </section>
      </div>
    </div>
  );
}
