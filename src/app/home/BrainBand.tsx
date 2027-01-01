"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ROLES } from "@/app/for-institutions/brain-data";

const STEP = 4200;

/** Home page feature band for Brain OS: recommendations rotate through each role. */
export function BrainBand() {
  const [n, setN] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setN((i) => (i + 1) % ROLES.length), STEP);
    return () => clearTimeout(t);
  }, [n, paused]);

  return (
    <div className="bb-band" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="bb-copy">
        <span className="bb-new"><i aria-hidden="true" />New · for universities and colleges</span>
        <h2 className="bb-title" aria-label="Brain OS"><span>Brain</span> <em>OS</em></h2>
        <p>The intelligent system that runs a whole campus. It sees what’s happening, recommends the next step for every role and explains why. <b>Powered by Inspire Brain.</b></p>
        <div className="bb-ctas">
          <Link className="btn bb-btn" href="/for-institutions">Explore Brain OS <Icon name="i-arrow" size={18} /></Link>
          <Link className="btn bb-ghost" href="/for-institutions#demo">Request a demo</Link>
        </div>
        <ul className="bb-mods" aria-label="Modules">
          {["AI recommendations", "LMS", "CRM & admissions", "Fees", "Management board", "Campus Life"].map((m) => <li key={m}>{m}</li>)}
        </ul>
      </div>
      <div className="bb-demo">
        <div className="bb-tabs" role="tablist" aria-label="Roles">
          {ROLES.map(([r], i) => (
            <button key={r} type="button" role="tab" aria-selected={i === n} onClick={() => setN(i)}>
              {r}
              {i === n && !paused && <span className="bb-prog" style={{ animationDuration: `${STEP}ms` }} key={n} />}
            </button>
          ))}
        </div>
        <div className="bb-card" key={n} aria-live="polite">
          <span className="bb-k"><i aria-hidden="true" /> Inspire Brain recommends</span>
          <b>{ROLES[n][1]}</b>
          <p><span>Why:</span> {ROLES[n][2]}</p>
          <small>Example for {ROLES[n][0].toLowerCase()}</small>
        </div>
      </div>
    </div>
  );
}
