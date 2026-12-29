"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { api, ApiFailure, formatLkr } from "@/lib/client";
import { CoffeeArt, YearCups } from "./CoffeeArt";

interface State {
  available: boolean; message?: string;
  partner: string; institution: string; sponsored: boolean;
  brand?: { short: string; color: string | null; logoUrl: string | null };
  used: { week: number; month: number; year: number }; limits: { week: number; month: number; year: number };
  eligible: boolean; blockedMessage: string | null; nextAt?: string | null; hasCoupon: boolean;
  coffee: { name: string; priceCents: number; discountCents: number; youPayCents: number } | null;
  history: { ref: string; at: string; outlet: string; coffee: string; priceCents: number; youPaidCents: number }[];
}
const RING = 2 * Math.PI * 120;
const when = (d: string) => new Date(d).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function CoffeeRedeem() {
  const [s, setS] = useState<State | null>(null);
  const [blocked, setBlocked] = useState<{ status: number; message: string } | null>(null);
  const [success, setSuccess] = useState<State["history"][number] | null>(null);
  const load = useCallback(() => api<State>("/coffee").then((r) => { setS(r); return r; }).catch((e: ApiFailure) => { setBlocked({ status: e.status, message: e.message }); return null; }), []);
  useEffect(() => { load(); }, [load]);

  if (blocked) {
    return (
      <div className="card" style={{ padding: 32, maxWidth: 560, display: "flex", flexDirection: "column", gap: 14 }}>
        <span className="eyebrow">Coffee Redeem</span>
        <h1 className="h-card" style={{ fontSize: 28, margin: 0 }}>{blocked.status === 401 ? "Sign in to get your free coffee" : "Coffee Redeem isn’t open for you yet"}</h1>
        <p className="muted" style={{ margin: 0 }}>{blocked.status === 401 ? "Coffee Redeem is part of your Student Pass." : blocked.message}</p>
        <div>{blocked.status === 401 ? <Link className="btn btn-primary" href="/login?next=/coffee">Sign in</Link> : <Link className="btn btn-ghost" href="/pass">Go to My Pass</Link>}</div>
      </div>
    );
  }
  if (!s) return <p className="muted">Loading Coffee Redeem…</p>;
  if (!s.available) return <div className="card panel" style={{ maxWidth: 560 }}><h1 className="h-card">Coffee Redeem</h1><p className="muted" style={{ margin: 0 }}>{s.message}</p></div>;

  return (
    <div className="coffee">
      <Hero s={s} />

      <div className="coffee-grid">
        <div className="card coffee-qr-card">
          {success ? <Success r={success} s={s} onDone={() => { setSuccess(null); load(); }} />
            : !s.eligible && s.nextAt ? <NextCoffee nextAt={s.nextAt} since={s.history[0]?.at ?? null} message={s.blockedMessage ?? ""} onReady={load} />
            : !s.eligible ? <Waiting message={s.blockedMessage ?? ""} />
            : !s.hasCoupon ? <Waiting message="No coffee coupons are available for your university right now. Please check back soon." />
            : <LiveCoupon state={s} onRedeemed={(r) => { setSuccess(r); }} reload={load} />}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {s.coffee && s.sponsored && s.coffee.youPayCents === 0 ? (
            <div className="card cf-treat">
              <span className="cf-treat-badge">☕ It’s on us</span>
              <h2 className="cf-treat-h">Your coffee is <em>free</em>.</h2>
              <p className="cf-treat-p">{s.institution} treats you to a {s.partner} coffee every week. No cash, no card, nothing to pay. Just show your code at the counter and enjoy.</p>
              <ul className="cf-treat-list">
                <li><span>🎓</span>A gift from {s.institution}</li>
                <li><span>☕</span>Freshly made by {s.partner}</li>
                <li><span>💛</span>Nothing to pay, ever</li>
              </ul>
            </div>
          ) : s.coffee && (
            <div className="card panel">
              <h2 className="h-card">Your coffee</h2>
              <div className="coffee-bill">
                <div><span>{s.coffee.name}</span><b>{formatLkr(s.coffee.priceCents)}</b></div>
                <div><span>{s.partner} student discount</span><b>− {formatLkr(s.coffee.discountCents)}</b></div>
                {s.sponsored && <div><span>Paid by {s.institution}</span><b>− {formatLkr(s.coffee.priceCents - s.coffee.discountCents)}</b></div>}
                <div className="total"><span>You pay at the counter</span><b>{s.coffee.youPayCents === 0 ? "Free" : formatLkr(s.coffee.youPayCents)}</b></div>
              </div>
            </div>
          )}
          <div className="card panel">
            <h2 className="h-card">Your allowance</h2>
            <div className="cf-allow">
              <div><b>{s.used.week}<small>/{s.limits.week}</small></b><span>this week</span></div>
              <div><b>{s.used.month}<small>/{s.limits.month}</small></b><span>this month</span></div>
              <div><b>{s.used.year}<small>/{s.limits.year}</small></b><span>this year</span></div>
            </div>
            <div className="cups-head"><span>Your year in coffee</span><span className="muted">{s.limits.year - s.used.year} left</span></div>
            <YearCups used={s.used.year} total={s.limits.year} />
          </div>
          <div className="card panel">
            <h2 className="h-card">History</h2>
            {s.history.length === 0 ? <p className="muted" style={{ margin: 0 }}>No coffees yet. Your first one is waiting for you.</p> : s.history.map((h) => (
              <div key={h.ref} className="list-row">
                <div><b>{h.coffee}</b><div className="meta">{h.outlet} · {when(h.at)} · {h.ref}</div></div>
                <div style={{ textAlign: "right" }}><span className="pill-ok">Redeemed ✓</span><div className="meta">{h.youPaidCents ? `You paid ${formatLkr(h.youPaidCents)}` : s.sponsored ? `On ${s.institution}` : "Free"}</div></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniCup() {
  return <svg viewBox="0 0 24 28" width="44" height="52"><rect x="3" y="4" width="18" height="4" rx="1.5" fill="#F15931" /><path d="M5 8 L19 8 L17.2 25 Q17 26.5 15.6 26.5 L8.4 26.5 Q7 26.5 6.8 25 Z" fill="#680007" /><rect x="5.6" y="13" width="12.8" height="5" fill="#FAF4F2" /></svg>;
}

/** University logo, or its name if there is no logo (or it fails to load). */
function UniMark({ url, label }: { url: string | null; label: string }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) return <span className="cf-uni">{label}</span>;
  return <img src={url} alt={label} height={34} style={{ width: "auto", maxWidth: 180 }} onError={() => setBroken(true)} />;
}

function Hero({ s }: { s: State }) {
  const free = s.sponsored;
  const pct = s.coffee ? Math.round((s.coffee.discountCents / s.coffee.priceCents) * 100) : 25;
  const label = s.brand?.short ?? s.institution;
  return (
    <div className="cf-hero" style={{ ["--uni" as string]: s.brand?.color ?? "#680007" }}>
      <div className="cf-hero-copy">
        <div className="cf-logos">
          <img src="/partners/barista/logo.png" alt={s.partner} width={96} height={50} />
          <span className="cf-sep" aria-hidden="true" />
          <UniMark url={s.brand?.logoUrl ?? null} label={label} />
        </div>
        <h1 className="cf-title">Study hard.<br /><span>{free ? "Coffee’s on us." : "Sip for less."}</span></h1>
        <p className="cf-sub">
          {free
            ? <>Every verified {s.institution} student gets one free coffee a week at {s.partner}. Just show your QR at the counter.</>
            : <>One coffee a week at {pct}% off at {s.partner}. Just show your QR at the counter.</>}
        </p>
        <div className="cf-strip">
          <div className="cf-strip-l"><MiniCup /><span>Study hard.<br />Sip {free ? "free" : "smart"}.</span></div>
          <div className="cf-strip-r">
            <div><b>01</b><span>a week</span></div>
            <div><b>04</b><span>a month</span></div>
            <div><b>48</b><span>a year</span></div>
          </div>
        </div>
      </div>
      <div className="cf-hero-art">
        {free && <span className="cf-badge">Free coffee</span>}
        <CoffeeArt color={s.brand?.color ?? "#680007"} label={label} />
      </div>
    </div>
  );
}

/** Live countdown to the next coffee, with a cup that fills as the wait goes by. */
function NextCoffee({ nextAt, since, message, onReady }: { nextAt: string; since: string | null; message: string; onReady: () => void }) {
  const end = Date.parse(nextAt);
  const start = since ? Date.parse(since) : end - 7 * 864e5;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, []);
  const left = now === null ? end - start : Math.max(0, end - now);
  useEffect(() => { if (now !== null && left === 0) onReady(); }, [now, left, onReady]);
  const pct = Math.min(1, Math.max(0, 1 - left / Math.max(1, end - start)));
  const d = Math.floor(left / 864e5), h = Math.floor((left % 864e5) / 36e5), m = Math.floor((left % 36e5) / 6e4), sec = Math.floor((left % 6e4) / 1e3);
  const unlock = new Date(end).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Colombo" }).replace(" at ", ", ");
  const fill = 236 - 172 * pct; // cup inside runs from y=64 (full) to y=236 (empty)
  return (
    <div className="nc">
      <span className="cf-ready"><span className="status-dot" />Next coffee brewing</span>
      <svg className="nc-cup" viewBox="0 0 200 250" aria-hidden="true">
        <defs><clipPath id="nc-clip"><path d="M42 64 L158 64 L146 226 Q145 236 135 236 L65 236 Q55 236 54 226 Z" /></clipPath></defs>
        <path d="M42 64 L158 64 L146 226 Q145 236 135 236 L65 236 Q55 236 54 226 Z" className="nc-glass" />
        <g clipPath="url(#nc-clip)">
          <rect x="30" y={fill} width="140" height="260" className="nc-coffee" />
          <path className="nc-wave" d={`M30 ${fill} q17.5 -8 35 0 t35 0 t35 0 t35 0 t35 0 v12 h-175 z`} />
        </g>
        <rect x="34" y="50" width="132" height="16" rx="6" className="nc-lid" />
        <path d="M48 50 Q52 34 70 32 L130 32 Q148 34 152 50 Z" className="nc-lid" />
        <g className="nc-steam" opacity={pct > .02 ? 1 : 0}>
          <path d="M80 26 q-8 -10 0 -20 t0 -20" /><path d="M100 26 q-8 -10 0 -20 t0 -20" /><path d="M120 26 q-8 -10 0 -20 t0 -20" />
        </g>
        <text x="100" y="160" textAnchor="middle" className="nc-pct">{Math.round(pct * 100)}%</text>
      </svg>
      <div className="nc-clock" role="timer" aria-live="off" aria-label={`Next coffee in ${d} days ${h} hours ${m} minutes`}>
        {([[d, "days"], [h, "hours"], [m, "min"], [sec, "sec"]] as [number, string][]).map(([v, l]) => (
          <div key={l}><b key={`${l}${v}`}>{String(v).padStart(2, "0")}</b><span>{l}</span></div>
        ))}
      </div>
      <p className="nc-when">Unlocks <b>{unlock}</b></p>
      <p className="tiny muted" style={{ margin: 0, textAlign: "center" }}>{message}</p>
    </div>
  );
}

function Waiting({ message }: { message: string }) {
  return (
    <div className="coffee-wait">
      <div className="coffee-cup" aria-hidden="true"><MiniCup /></div>
      <h2 className="h-card" style={{ margin: 0 }}>Not available right now</h2>
      <p className="muted" style={{ margin: 0 }}>{message}</p>
    </div>
  );
}

function Success({ r, s, onDone }: { r: State["history"][number]; s: State; onDone: () => void }) {
  const free = !r.youPaidCents;
  return (
    <div className="cf-yay" role="status">
      <div className="cf-yay-art" aria-hidden="true">
        <span className="cf-yay-steam"><i /><i /><i /></span>
        <svg viewBox="0 0 120 130" width="120" height="130">
          <rect x="18" y="14" width="84" height="16" rx="7" fill="#F15931" />
          <rect x="28" y="6" width="64" height="10" rx="5" fill="#C8401C" />
          <path d="M24 30 H96 L88 118 Q87 124 80 124 H40 Q33 124 32 118 Z" fill="#680007" />
          <rect x="27" y="58" width="66" height="30" fill="#FAF4F2" />
          <path d="M50 73 l7 7 l14 -15" fill="none" stroke="#F15931" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="cf-yay-spark s1">✦</span><span className="cf-yay-spark s2">✦</span><span className="cf-yay-spark s3">✦</span>
      </div>
      <h2 className="cf-yay-h">Grab your coffee! ☕</h2>
      <p className="cf-yay-p">
        {free
          ? <>Your coffee is being made at {r.outlet}. {s.sponsored ? <>It’s on {s.institution}, so there’s nothing to pay.</> : <>There’s nothing to pay.</>} Enjoy every sip.</>
          : <>Your coffee is being made at {r.outlet}. Please pay <b>{formatLkr(r.youPaidCents)}</b> at the counter. Enjoy!</>}
      </p>
      <p className="cf-yay-ref">{r.coffee} · {when(r.at)} · Receipt {r.ref}</p>
      <button className="btn btn-primary" onClick={onDone}>Done</button>
    </div>
  );
}

/**
 * Shows the 60-second QR. The next code is fetched a few seconds before this one runs out and
 * cross-faded in, so the QR never blanks; the ring drains smoothly with requestAnimationFrame.
 */
const PREFETCH_MS = 5000;
function LiveCoupon({ state, onRedeemed, reload }: { state: State; onRedeemed: (r: State["history"][number]) => void; reload: () => Promise<State | null> }) {
  const [layers, setLayers] = useState<{ id: number; svg: string }[]>([]);
  const [exp, setExp] = useState(0);
  const [ttl, setTtl] = useState(60_000);
  const [secs, setSecs] = useState(60);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const ring = useRef<SVGCircleElement>(null);
  const expRef = useRef(0);
  const seen = useRef(state.history[0]?.ref ?? null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    let n = 0;
    const refresh = () => {
      if (document.hidden) { timer = setTimeout(refresh, 1000); return; } // don't burn tokens in the background
      api<{ token: string; expiresAt: string; ttlSeconds?: number }>("/coffee/qr", { method: "POST" })
        .then(async (t) => {
          const qr = await QRCode.toString(t.token, { type: "svg", errorCorrectionLevel: "M", margin: 0 });
          if (cancelled) return;
          const e = Date.parse(t.expiresAt);
          const id = ++n;
          setLayers((l) => [...l.slice(-1), { id, svg: qr }]);
          setTimeout(() => !cancelled && setLayers((l) => l.filter((x) => x.id === id)), 700); // drop the faded-out code
          expRef.current = e; setExp(e); setTtl((t.ttlSeconds ?? 60) * 1000);
          setError(null); setStale(false);
          timer = setTimeout(refresh, Math.max(800, e - Date.now() - PREFETCH_MS));
        })
        .catch((e: ApiFailure) => {
          if (cancelled) return;
          if (e.code === "LIMIT" || e.code === "NO_COUPONS") { setError(e.message); reload(); return; }
          // Keep showing the current code while it's still valid; retry quickly.
          if (Date.now() > expRef.current) { setStale(true); setError(e.message); }
          timer = setTimeout(refresh, 2500);
        });
    };
    refresh();
    const vis = () => { if (!document.hidden && Date.now() > expRef.current - PREFETCH_MS) { clearTimeout(timer); refresh(); } };
    document.addEventListener("visibilitychange", vis);
    return () => { cancelled = true; clearTimeout(timer); document.removeEventListener("visibilitychange", vis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Smooth ring + once-a-second label. A refill animates; the drain is continuous.
  useEffect(() => {
    let raf = 0;
    let last = -1;
    let lastFrac = 0;
    // Count down to when the next code fades in (a few seconds before this one expires).
    const end = exp - PREFETCH_MS, span = ttl - PREFETCH_MS;
    const frame = () => {
      const left = Math.max(0, end - Date.now());
      const frac = exp ? Math.min(1, left / span) : 1;
      const c = ring.current;
      if (c) {
        c.style.transition = frac - lastFrac > 0.15 ? "stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)" : "none";
        c.style.strokeDashoffset = String(RING * (1 - frac));
      }
      lastFrac = frac;
      const s = Math.ceil(left / 1000);
      if (s !== last) { last = s; setSecs(s); }
      if (exp && Date.now() > exp) setStale(true);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [exp, ttl]);

  // Watch for the till confirming the redemption.
  useEffect(() => {
    const i = setInterval(async () => {
      if (document.hidden) return;
      const r = await reload();
      const latest = r?.history[0];
      if (latest && latest.ref !== seen.current) { seen.current = latest.ref; onRedeemed(latest); }
    }, 4000);
    return () => clearInterval(i);
  }, [reload, onRedeemed]);

  return (
    <div className="coffee-live">
      <span className="cf-ready"><span className="status-dot" />{state.coffee?.youPayCents === 0 ? "Your free coffee is ready" : "Your coffee is ready"}</span>
      <div className="qr-wrap coffee-qr">
        <svg className="ring" viewBox="0 0 250 250" aria-hidden="true">
          <circle cx="125" cy="125" r="120" stroke="rgba(127,127,140,.25)" />
          <circle ref={ring} className="ring-c" cx="125" cy="125" r="120" strokeLinecap="round" style={{ strokeDasharray: RING.toFixed(1) }} />
        </svg>
        <div className={`qr-box qr-stack${stale ? " is-stale" : ""}`} role="img" aria-label="Your coffee QR code" aria-busy={!layers.length}>
          {!layers.length && <span className="qr-skeleton" aria-hidden="true"><span className="qr-skel-cup">☕</span></span>}
          {layers.map((l, i) => (
            <span key={l.id} className={`qr-layer${i === layers.length - 1 ? " in" : " out"}`} dangerouslySetInnerHTML={{ __html: l.svg }} />
          ))}
          {stale && layers.length > 0 && <span className="qr-stale-note">Getting a new code…</span>}
        </div>
      </div>
      <div className="coffee-timer" aria-live="polite">
        {!layers.length ? "Preparing your code…" : stale ? "Updating…" : <>New code in <b>0:{String(secs).padStart(2, "0")}</b></>}
      </div>
      {error && <div className="form-error" style={{ width: "100%" }}>{error}</div>}
      <p className="coffee-instr">{state.sponsored && state.coffee?.youPayCents === 0
        ? <>Show this code at any {state.partner} counter. Your coffee is on {state.institution}.</>
        : <>Show this code at any {state.partner} counter to get your coffee.</>}</p>
      <p className="tiny muted" style={{ margin: 0, textAlign: "center" }}>For your safety the code refreshes every minute, so screenshots won’t work.</p>
    </div>
  );
}
