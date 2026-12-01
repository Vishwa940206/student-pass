import Link from "next/link";
import { Icon, Logo } from "@/components/Icon";
import { PassCard } from "@/components/PassCard";
import { WaitlistForm } from "./WaitlistForm";

const FEATURES: [string, string][] = [
  ["Student offers", "var(--coral)"], ["Campus Life", "var(--lilac)"], ["Pay fees", "var(--cyan)"],
  ["Pass Points", "var(--sun)"], ["Student Shop", "var(--mint)"], ["Pathways", "var(--pink)"],
];

/** Pre-launch landing page (shown at "/" while COMING_SOON is on; see src/lib/site.ts). */
export function ComingSoon() {
  return (
    <div className="coming-soon">
      <div className="cs-glow" aria-hidden="true"><span className="g1" /><span className="g2" /><span className="g3" /></div>

      <header className="cs-top">
        <span className="brand"><span className="brand-mark"><Logo size={16} /></span><span className="brand-word">Student Pass</span></span>
        <Link className="btn btn-ghost btn-sm" href="/login">Partner sign in</Link>
      </header>

      <main className="cs-main">
        <section className="cs-copy">
          <span className="pill-label"><span className="dot-g cs-pulse" />Launching soon in Sri Lanka</span>
          <h1 className="h-hero">Your student status is about to get you <span className="g-text">more.</span></h1>
          <p className="lead">
            One verified pass for student offers, campus life, fee payments and rewards, wherever you study in Sri Lanka.
            We’re putting on the finishing touches.
          </p>
          <WaitlistForm />
          <ul className="cs-features" aria-label="What’s coming">
            {FEATURES.map(([f, c]) => <li key={f}><span className="dot" style={{ background: c }} />{f}</li>)}
          </ul>
        </section>

        <section className="cs-visual" aria-hidden="true">
          <div className="cs-ring" />
          <div className="cs-card">
            <PassCard skin="graphite" name="Your name" meta="Verified student" edition="SOON" maxWidth={440} />
          </div>
          <span className="float-chip cs-chip-a"><Icon name="i-check" size={16} />Weekly coffee · −LKR 950</span>
          <span className="float-chip fc-b cs-chip-b"><Icon name="i-star" size={16} />+120 Pass Points</span>
          <span className="float-chip cs-chip-c"><Icon name="i-card" size={16} />Semester fee paid</span>
        </section>
      </main>

      <div className="cs-foot">
        <span>© 2026 Student Pass · studentpass.lk</span>
        <span className="cs-links">
          <Link href="/for-institutions">For institutions</Link>
          <Link href="/login">Sign in</Link>
        </span>
      </div>
    </div>
  );
}
