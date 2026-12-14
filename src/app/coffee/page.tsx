import type { Metadata } from "next";
import { CoffeeRedeem } from "./CoffeeRedeem";

export const metadata: Metadata = { title: "Coffee Redeem" };

export default function CoffeePage() {
  return (
    <div className="wrap">
      <section style={{ paddingTop: 40, paddingBottom: 40 }}>
        <CoffeeRedeem />
      </section>
    </div>
  );
}
