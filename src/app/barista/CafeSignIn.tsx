"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { api, authChanged } from "@/lib/client";

/** Barista's own sign-in: a full-screen, Barista-branded page, separate from the student login. */
export function CafeSignIn({ onIn }: { onIn: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const art = useRef<HTMLElement>(null);
  function tilt(e: React.PointerEvent<HTMLElement>) {
    const el = art.current; if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    el.style.setProperty("--py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(null);
    try {
      await api("/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
      authChanged();
      onIn();
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  return (
    <div className="bx">
      <section className="bx-art" aria-hidden="true" ref={art} onPointerMove={tilt} onPointerLeave={() => { art.current?.style.setProperty("--px", "0"); art.current?.style.setProperty("--py", "0"); }}>
        <div className="bx-art-top">
          <span className="bx-logo-pill"><img src="/partners/barista/logo.png" alt="" width={96} height={51} /></span>
          <span className="bx-x">× Student Pass</span>
        </div>
        <div className="bx-scene"><CoffeeScene /></div>
        <div className="bx-art-copy">
          <p className="bx-kicker">Barista partner portal</p>
          <h2 className="bx-quote"><span>Every cup served.</span><em>Every cup counted.</em></h2>
          <ul className="bx-chips">
            <li><span>☕</span>Scan &amp; serve</li>
            <li><span>🎓</span>Coupons by university</li>
            <li><span>📈</span>Daily settlement</li>
          </ul>
        </div>
      </section>

      <section className="bx-form-side">
        <form className="bx-form" onSubmit={submit} noValidate>
          <img className="bx-form-logo" src="/partners/barista/logo.png" alt="Barista" width={124} height={66} />
          <div>
            <h1 className="bx-h1">Welcome back</h1>
            <p className="bx-sub">Sign in to manage outlets, coupons and what each university owes.</p>
          </div>
          <label className="bx-field">
            <span>Email</span>
            <span className="bx-input">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4z M4 7l8 6 8-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>
              <input name="email" type="email" autoComplete="username" required placeholder="you@barista.lk" />
            </span>
          </label>
          <label className="bx-field">
            <span>Password</span>
            <span className="bx-input">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" strokeWidth="1.7" /></svg>
              <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required placeholder="Your password" />
              <button type="button" className="bx-eye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button>
            </span>
          </label>
          {error && <p className="bx-error" role="alert">{error}</p>}
          <button className="bx-btn" disabled={busy}>
            {busy ? "Signing in…" : <>Sign in <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></>}
          </button>
          <a className="bx-till" href="/barista/till">
            <span className="bx-till-ic">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </span>
            <span><b>Working at the counter?</b><small>Open the Barista Till app to scan student QR codes</small></span>
            <em>→</em>
          </a>
          <p className="bx-foot">No login yet? Your Barista admin creates one under Outlets &amp; team.<br />Powered by Student Pass</p>
        </form>
      </section>
    </div>
  );
}

/** Illustrated latte with heart art and a Barista takeaway cup: soft rising steam, a light sheen,
 *  drifting beans and warm floating specks. Layers shift a little with the pointer (desktop). */
function CoffeeScene() {
  const bean = (x: number, y: number, r: number, s: number, cls: string) => (
    <g transform={`translate(${x} ${y})`}><g className={`bx-bean ${cls}`}><g transform={`rotate(${r}) scale(${s})`}>
      <ellipse rx="13" ry="18" fill="url(#bx-bean)" />
      <path d="M0 -16 C -6 -6, 6 6, 0 16" fill="none" stroke="#2A0F07" strokeWidth="2.4" strokeLinecap="round" />
    </g></g></g>
  );
  const MUG = "M96 200 L324 200 L312 330 Q306 366 268 368 L152 368 Q114 366 108 330 Z";
  const CUP = "M318 150 L418 150 L404 384 Q403 392 395 392 L341 392 Q333 392 332 384 Z";
  return (
    <svg viewBox="0 0 540 440" className="bx-svg">
      <defs>
        <radialGradient id="bx-glow"><stop offset="0" stopColor="#FF8A5C" stopOpacity=".5" /><stop offset=".55" stopColor="#F15931" stopOpacity=".16" /><stop offset="1" stopColor="#F15931" stopOpacity="0" /></radialGradient>
        <linearGradient id="bx-mug" x1="0" x2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".55" stopColor="#FAF4F2" /><stop offset="1" stopColor="#E2D3CD" /></linearGradient>
        <radialGradient id="bx-crema" cx=".45" cy=".4"><stop offset="0" stopColor="#D9A066" /><stop offset=".7" stopColor="#A2602F" /><stop offset="1" stopColor="#6B3417" /></radialGradient>
        <linearGradient id="bx-take" x1="0" x2="1"><stop offset="0" stopColor="#FF7A50" /><stop offset=".5" stopColor="#F15931" /><stop offset="1" stopColor="#B8401D" /></linearGradient>
        <linearGradient id="bx-lid" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7A0C12" /><stop offset="1" stopColor="#4D0005" /></linearGradient>
        <radialGradient id="bx-bean" cx=".35" cy=".3"><stop offset="0" stopColor="#8A4A26" /><stop offset="1" stopColor="#3B1A0C" /></radialGradient>
        <linearGradient id="bx-saucer" x1="0" x2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#D9C8C1" /></linearGradient>
        <linearGradient id="bx-wisp" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stopColor="#FFF6F0" stopOpacity=".85" /><stop offset=".6" stopColor="#FFF6F0" stopOpacity=".35" /><stop offset="1" stopColor="#FFF6F0" stopOpacity="0" /></linearGradient>
        <linearGradient id="bx-sheen" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <filter id="bx-soft" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <clipPath id="bx-clip-mug"><path d={MUG} /></clipPath>
        <clipPath id="bx-clip-cup"><path d={CUP} /></clipPath>
      </defs>

      <circle className="bx-glow" cx="250" cy="236" r="215" fill="url(#bx-glow)" />

      {/* warm specks drifting up */}
      <g className="bx-specks" fill="#FFD2BC">
        {[[120, 330, 0], [180, 360, 1.8], [400, 340, 3.1], [460, 300, 4.4], [300, 380, 2.4], [70, 260, 5.2], [500, 220, 0.9]].map(([x, y, d], i) => (
          <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.6 : 1.7} style={{ animationDelay: `-${d}s` }} />
        ))}
      </g>

      <g className="bx-layer-back">
        {/* takeaway cup, behind */}
        <g transform="translate(44 0)">
          <ellipse className="bx-shadow-b" cx="368" cy="392" rx="62" ry="9" fill="#000" opacity=".25" />
          <g className="bx-float-b">
            <path d={CUP} fill="url(#bx-take)" />
            <path d="M322 230 L414 230 L410 300 L326 300 Z" fill="#FAF4F2" />
            <image href="/partners/barista/logo.png" x="331" y="246" width="74" height="39" />
            <g clipPath="url(#bx-clip-cup)"><rect className="bx-sheen s-b" x="250" y="120" width="60" height="300" fill="url(#bx-sheen)" transform="skewX(-18)" /></g>
            <rect x="310" y="132" width="116" height="20" rx="8" fill="url(#bx-lid)" />
            <path d="M322 132 Q368 108 414 132 Z" fill="#680007" />
            <rect x="357" y="114" width="22" height="6" rx="3" fill="#4D0005" />
          </g>
        </g>
      </g>

      <g className="bx-layer-front">
        {/* steam: soft, blurred wisps that rise, sway and fade */}
        <g fill="none" stroke="url(#bx-wisp)" strokeWidth="7" strokeLinecap="round" filter="url(#bx-soft)">
          <path className="bx-wisp w1" d="M176 182 C 156 150, 196 128, 176 96 C 160 70, 186 50, 178 26" />
          <path className="bx-wisp w2" d="M212 186 C 194 152, 232 132, 212 100 C 198 76, 222 58, 216 36" />
          <path className="bx-wisp w3" d="M246 182 C 230 152, 266 132, 246 100 C 234 80, 254 64, 250 46" />
        </g>

        {/* latte mug on saucer */}
        <ellipse className="bx-shadow-a" cx="210" cy="390" rx="150" ry="22" fill="#000" opacity=".25" />
        <g className="bx-float-a">
          <ellipse cx="210" cy="376" rx="150" ry="24" fill="url(#bx-saucer)" />
          <ellipse cx="210" cy="372" rx="104" ry="12" fill="#CDBAB2" opacity=".6" />
          <path d="M312 238 C 372 232, 376 318, 316 318" fill="none" stroke="url(#bx-mug)" strokeWidth="20" strokeLinecap="round" />
          <path d={MUG} fill="url(#bx-mug)" />
          <rect x="108" y="300" width="216" height="9" fill="#F15931" opacity=".9" />
          <g clipPath="url(#bx-clip-mug)"><rect className="bx-sheen s-a" x="20" y="180" width="70" height="220" fill="url(#bx-sheen)" transform="skewX(-18)" /></g>
          <ellipse cx="210" cy="200" rx="114" ry="26" fill="#E9DBD5" />
          <ellipse cx="210" cy="202" rx="102" ry="21" fill="url(#bx-crema)" />
          <ellipse className="bx-crema-glint" cx="186" cy="196" rx="34" ry="7" fill="#F3CFA4" opacity=".35" />
          {/* latte-art heart */}
          <g className="bx-heart">
            <path d="M210 216 C 176 206, 172 186, 192 184 C 202 183, 208 190, 210 195 C 212 190, 218 183, 228 184 C 248 186, 244 206, 210 216 Z" fill="#FFF4EA" opacity=".95" />
            <path d="M210 196 L210 214" stroke="#C88A55" strokeWidth="2" />
          </g>
        </g>
      </g>

      <g className="bx-layer-beans">
        {bean(72, 380, -30, 1, "b1")}
        {bean(110, 412, 25, 0.8, "b2")}
        {bean(478, 410, 50, 0.85, "b3")}
        {bean(300, 86, -20, 0.6, "b4")}
        {bean(60, 120, 40, 0.65, "b5")}
      </g>
    </svg>
  );
}
