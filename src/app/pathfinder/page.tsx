import type { Metadata } from "next";
import { PathFinder } from "./PathFinder";

export const metadata: Metadata = {
  title: "Path finder: see what you can become",
  description: "For students after O/L or A/L. Five quick questions about your results and what you enjoy. Free, with no sign-up.",
};

export default function Page() {
  return (
    <div className="wrap">
      <section style={{ paddingTop: 40 }}>
        <div className="bos-head">
          <span className="eyebrow">Path finder</span>
          <h1 className="h-sec page-title">See what you can become.</h1>
          <p className="muted">For students after O/L or A/L. Five quick questions about your results and what you enjoy. Free, with no sign-up.</p>
        </div>
        <div className="pf">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <figure className="pf-ph"><img src="/img/openday.jpg" alt="" /></figure>
          <PathFinder />
        </div>
      </section>
    </div>
  );
}
