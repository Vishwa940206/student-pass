"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiFailure, authChanged, formatLkr } from "@/lib/client";
import { useQrScanner } from "./useQrScanner";
import { getFix } from "@/lib/geo-client";
import { fmtDistance, rankOutlets, type Fix } from "@/lib/coffee/distance";

interface Outlet { id: string; name: string; code: string; district: string; today: number; lat: number | null; lng: number | null; radiusM: number }
interface Till { role: "partner-admin" | "partner-staff"; merchant: string; user: { name: string }; locations: Outlet[] }
interface Preview { student: { firstName: string; institution: string }; coffee: string; priceCents: number; discountBps: number; discountCents: number; payableCents: number; payer: "INSTITUTION" | "STUDENT"; studentPaysCents: number; confirmBy: string }
interface Done { ref: string; coffee: string; studentPaysCents: number; outlet: string; student?: { firstName: string; institution: string } }

type Screen =
  | { k: "loading" } | { k: "signin" } | { k: "denied"; message: string }
  | { k: "outlet" } | { k: "scan" } | { k: "manual" }
  | { k: "checking" } | { k: "review"; token: string; p: Preview; key: string }
  | { k: "done"; d: Done } | { k: "error"; title: string; message: string };

const LOC_KEY = "barista-till:outlet";
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* not supported */ } };

/** Friendlier words for the server's refusals. */
function explain(e: ApiFailure): { title: string; message: string } {
  const m = e.message || "Something went wrong";
  if (/expired/i.test(m)) return { title: "Code expired", message: "Ask the student to open Coffee Redeem again. The code refreshes every 60 seconds." };
  if (/already|used/i.test(m)) return { title: "Already redeemed", message: m };
  if (/limit|this week|this month|this year/i.test(m)) return { title: "No coffee left", message: m };
  if (e.status === 401) return { title: "Signed out", message: "Please sign in again." };
  if (/turn on location/i.test(m)) return { title: "Turn on location", message: `${m}. Allow location for this app in the phone’s settings, then try again.` };
  if (/isn’t at|isn't at/i.test(m)) return { title: "Wrong outlet?", message: `${m}. Check the outlet at the top, or move closer to the counter and scan again.` };
  return { title: "Can’t redeem", message: m };
}

export function TillApp() {
  const [till, setTill] = useState<Till | null>(null);
  const [outletId, setOutletId] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>({ k: "loading" });
  const [menu, setMenu] = useState(false);
  const [fix, setFix] = useState<Fix | null>(null);
  const [auto, setAuto] = useState(false);

  const load = useCallback((keepScreen = false) => api<Till>("/coffee/till").then(async (t) => {
    setTill(t);
    if (keepScreen) return;
    const saved = localStorage.getItem(LOC_KEY);
    let pick = t.locations.find((l) => l.id === saved)?.id ?? (t.locations.length === 1 ? t.locations[0].id : null);
    let detected = false;
    // Outlets with a saved position: let GPS choose the one this phone is at.
    if (t.locations.some((l) => l.lat != null)) {
      const f = await getFix();
      setFix(f ?? null);
      const near = rankOutlets(t.locations, f).find((r) => r.inRange);
      if (near) { pick = near.o.id; detected = true; localStorage.setItem(LOC_KEY, pick); }
      else if (f && t.locations.find((l) => l.id === pick)?.lat != null) pick = null; // saved outlet is out of range: ask
    }
    setAuto(detected);
    setOutletId(pick);
    setScreen(pick ? { k: "scan" } : { k: "outlet" });
  }).catch((e: ApiFailure) => {
    setScreen(e.status === 401 ? { k: "signin" } : { k: "denied", message: e.message });
  }), []);
  useEffect(() => { load(); }, [load]);

  const outlet = till?.locations.find((l) => l.id === outletId) ?? null;
  const chooseOutlet = (id: string) => { localStorage.setItem(LOC_KEY, id); setOutletId(id); setAuto(false); setScreen({ k: "scan" }); };
  const position = async () => { const f = await getFix(); if (f) setFix(f); return f ? { lat: f.lat, lng: f.lng, accuracy: f.accuracy } : undefined; };
  const openPicker = () => { setScreen({ k: "outlet" }); getFix(0).then((f) => f && setFix(f)); };
  const signOut = async () => { setMenu(false); await api("/auth/logout", { method: "POST" }).catch(() => {}); authChanged(); setTill(null); setScreen({ k: "signin" }); };

  const check = useCallback(async (raw: string) => {
    const token = raw.trim();
    if (!token || !outletId) return;
    buzz(30);
    setScreen({ k: "checking" });
    try {
      const p = await api<Preview>("/coffee/till/scan", { method: "POST", json: { token, locationId: outletId, position: await position() } });
      setScreen({ k: "review", token, p, key: crypto.randomUUID() });
    } catch (e) { buzz([60, 60, 60]); setScreen({ k: "error", ...explain(e as ApiFailure) }); }
  }, [outletId]);

  const confirm = async (s: Extract<Screen, { k: "review" }>) => {
    try {
      const r = await api<{ redemption: Done }>("/coffee/till/redeem", { method: "POST", json: { token: s.token, locationId: outletId, position: await position() }, headers: { "idempotency-key": s.key } });
      buzz([40, 50, 120]);
      setScreen({ k: "done", d: { ...r.redemption, student: r.redemption.student ?? s.p.student } });
      load(true);
    } catch (e) { buzz([60, 60, 60]); setScreen({ k: "error", ...explain(e as ApiFailure) }); }
  };

  if (screen.k === "loading") return <div className="ta-splash"><img src="/partners/barista/logo.png" alt="Barista" width={140} height={74} /><span className="ta-spin" /></div>;
  if (screen.k === "signin") return <SignIn onIn={() => { setScreen({ k: "loading" }); load(); }} />;
  if (screen.k === "denied") return (
    <Shell>
      <div className="ta-center">
        <Brand big />
        <h1 className="ta-h1">This app is for Barista staff</h1>
        <p className="ta-p">{screen.message}</p>
        <button className="ta-btn" onClick={signOut}>Sign in with a Barista login</button>
      </div>
    </Shell>
  );

  return (
    <Shell>
      <header className="ta-top">
        <Brand />
        {outlet && screen.k !== "outlet" && (
          <button className="ta-outlet-chip" onClick={openPicker} aria-label={`Outlet: ${outlet.name}${auto ? " (detected by location)" : ""}. Change outlet`}>
            {auto ? <span aria-hidden="true">📍</span> : <span className="ta-dot" />}{outlet.name}<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          </button>
        )}
        <button className="ta-icon" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
        </button>
        {menu && (
          <div className="ta-menu" role="menu">
            <div className="ta-menu-who"><b>{till?.user.name}</b><span>{till?.merchant} · {till?.role === "partner-admin" ? "Admin" : "Till staff"}</span></div>
            <button role="menuitem" onClick={() => { setMenu(false); openPicker(); }}>Change outlet</button>
            {till?.role === "partner-admin" && <a role="menuitem" href="/barista">Open Barista portal</a>}
            <button role="menuitem" onClick={signOut}>Sign out</button>
          </div>
        )}
      </header>

      {screen.k === "outlet" && till && <OutletPicker till={till} current={outletId} fix={fix} onPick={chooseOutlet} />}
      {(screen.k === "scan" || screen.k === "checking") && outlet && <ScanScreen outlet={outlet} checking={screen.k === "checking"} onCode={check} onManual={() => setScreen({ k: "manual" })} />}
      {screen.k === "manual" && <Manual onCheck={check} onBack={() => setScreen({ k: "scan" })} />}
      {screen.k === "review" && <Review s={screen} onConfirm={() => confirm(screen)} onCancel={() => setScreen({ k: "scan" })} onExpired={() => setScreen({ k: "error", title: "Time’s up", message: "Confirm within 2 minutes of scanning. Scan the student’s code again." })} />}
      {screen.k === "done" && <Success d={screen.d} onNext={() => setScreen({ k: "scan" })} />}
      {screen.k === "error" && <Problem title={screen.title} message={screen.message} onRetry={() => setScreen({ k: "scan" })} />}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add("ta-lock");
    return () => document.documentElement.classList.remove("ta-lock");
  }, []);
  return <div className="ta-shell">{children}</div>;
}

function Brand({ big = false }: { big?: boolean }) {
  return (
    <div className={big ? "ta-brand big" : "ta-brand"}>
      <img src="/partners/barista/logo.png" alt="Barista" width={big ? 150 : 74} height={big ? 79 : 39} />
      {!big && <span className="ta-brand-tag">Till</span>}
    </div>
  );
}

function SignIn({ onIn }: { onIn: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(null);
    try { await api("/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } }); authChanged(); onIn(); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <Shell>
      <form className="ta-signin" onSubmit={submit}>
        <div className="ta-signin-hero">
          <div className="ta-steam" aria-hidden="true"><i /><i /><i /></div>
          <Brand big />
          <p className="ta-kicker">Student coffee till</p>
        </div>
        <div className="ta-fields">
          <label className="ta-field"><span>Email</span><input name="email" type="email" autoComplete="username" inputMode="email" required /></label>
          <label className="ta-field"><span>Password</span><input name="password" type="password" autoComplete="current-password" required /></label>
          {error && <p className="ta-err" role="alert">{error}</p>}
          <button className="ta-btn" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <p className="ta-fine">Use the login your Barista admin gave you.</p>
        </div>
        <p className="ta-powered">with Student Pass</p>
      </form>
    </Shell>
  );
}

function OutletPicker({ till, current, fix, onPick }: { till: Till; current: string | null; fix: Fix | null; onPick: (id: string) => void }) {
  const ranked = rankOutlets(till.locations, fix);
  const geo = till.locations.some((l) => l.lat != null);
  return (
    <section className="ta-pane">
      <p className="ta-kicker">Good to see you, {till.user.name.split(" ")[0]}</p>
      <h1 className="ta-h1">Which outlet are you at?</h1>
      <p className="ta-p">{geo && !fix ? "Turn on location so the app can find your outlet. Outlets with a saved location only accept phones that are there." : geo ? "Sorted by distance. Outlets out of range can’t redeem from this phone." : "This phone remembers it. You can change it any time from the top bar."}</p>
      {till.locations.length === 0 ? (
        <div className="ta-empty">No outlets are open for redemptions yet. Ask your Barista admin to add your outlet.</div>
      ) : (
        <ul className="ta-outlets">
          {ranked.map(({ o: l, d, inRange }) => (
            <li key={l.id}>
              <button className={l.id === current ? "on" : ""} onClick={() => onPick(l.id)} style={inRange === false ? { opacity: 0.55 } : undefined}>
                <span className="ta-code">{l.code}</span>
                <span className="ta-outlet-txt"><b>{l.name}{inRange ? " · 📍 You’re here" : ""}</b><small>{l.district} · {l.today} coffee{l.today === 1 ? "" : "s"} today{d != null ? ` · ${fmtDistance(d)} away` : ""}</small></span>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ScanScreen({ outlet, checking, onCode, onManual }: { outlet: Outlet; checking: boolean; onCode: (c: string) => void; onManual: () => void }) {
  const { video, error, ready, torch, toggleTorch } = useQrScanner(!checking, "BC1.", onCode);
  return (
    <section className="ta-scan">
      <div className="ta-cam">
        <video ref={video} muted playsInline aria-hidden="true" />
        <div className="ta-mask" aria-hidden="true">
          <div className="ta-window">
            <i className="c tl" /><i className="c tr" /><i className="c bl" /><i className="c br" />
            {ready && !checking && <span className="ta-laser" />}
            {checking && <span className="ta-checking"><span className="ta-spin" />Checking…</span>}
          </div>
        </div>
        {!ready && !error && <p className="ta-cam-msg">Starting camera…</p>}
        {error && <p className="ta-cam-msg err">{error}</p>}
        {torch.supported && (
          <button className={torch.on ? "ta-torch on" : "ta-torch"} onClick={toggleTorch} aria-pressed={torch.on} aria-label="Torch">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 2h8l-1 6h-6zM9 8h6l-1 6v8h-4v-8z" fill="currentColor" /></svg>
          </button>
        )}
      </div>
      <div className="ta-sheet">
        <p className="ta-sheet-title">Scan the student’s Coffee Redeem QR</p>
        <div className="ta-stats">
          <div><b>{outlet.today}</b><span>today at {outlet.name}</span></div>
          <button className="ta-ghost" onClick={onManual}>Type code</button>
        </div>
      </div>
    </section>
  );
}

function Manual({ onCheck, onBack }: { onCheck: (c: string) => void; onBack: () => void }) {
  const [code, setCode] = useState("");
  return (
    <section className="ta-pane">
      <h1 className="ta-h1">Type the code</h1>
      <p className="ta-p">If the camera won’t read it, ask the student to tap the QR to copy the code, then paste it here. It starts with BC1.</p>
      <form onSubmit={(e) => { e.preventDefault(); onCheck(code); }} className="ta-fields">
        <label className="ta-field"><span>Coffee code</span><input value={code} onChange={(e) => setCode(e.target.value)} autoFocus autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="BC1.…" /></label>
        <button className="ta-btn" disabled={!code.trim()}>Check code</button>
        <button type="button" className="ta-ghost wide" onClick={onBack}>Back to camera</button>
      </form>
    </section>
  );
}

function Review({ s, onConfirm, onCancel, onExpired }: { s: Extract<Screen, { k: "review" }>; onConfirm: () => Promise<void>; onCancel: () => void; onExpired: () => void }) {
  const [busy, setBusy] = useState(false);
  const end = Date.parse(s.p.confirmBy);
  const [left, setLeft] = useState(() => Math.max(0, end - Date.now()));
  const expired = useRef(false);
  useEffect(() => {
    const i = setInterval(() => {
      const l = Math.max(0, end - Date.now()); setLeft(l);
      if (l === 0 && !expired.current) { expired.current = true; onExpired(); }
    }, 250);
    return () => clearInterval(i);
  }, [end, onExpired]);
  const free = s.p.studentPaysCents === 0;
  const secs = Math.ceil(left / 1000);
  const initial = s.p.student.firstName.charAt(0).toUpperCase();
  return (
    <section className="ta-pane ta-review">
      <div className="ta-valid"><span className="ta-tick" aria-hidden="true">✓</span>Valid coffee code</div>
      <div className="ta-student">
        <div className="ta-avatar" aria-hidden="true">{initial}</div>
        <div><h1 className="ta-name">{s.p.student.firstName}</h1><p className="ta-uni">{s.p.student.institution}</p></div>
      </div>
      <div className="ta-ticket">
        <div className="ta-ticket-row"><span>{s.p.coffee}</span><b>{formatLkr(s.p.priceCents)}</b></div>
        <div className="ta-ticket-row"><span>Barista discount · {s.p.discountBps / 100}%</span><b>− {formatLkr(s.p.discountCents)}</b></div>
        <div className="ta-ticket-row"><span>{s.p.payer === "INSTITUTION" ? `Billed to ${s.p.student.institution}` : "Student pays"}</span><b>{formatLkr(s.p.payableCents)}</b></div>
        <div className="ta-perf" aria-hidden="true" />
        <div className={free ? "ta-collect free" : "ta-collect"}>
          <span>{free ? "Collect" : "Collect from student"}</span>
          <b>{free ? "Nothing · Free" : formatLkr(s.p.studentPaysCents)}</b>
        </div>
      </div>
      <div className="ta-actions">
        <button className="ta-btn big" disabled={busy} onClick={async () => { setBusy(true); await onConfirm(); }}>
          {busy ? "Redeeming…" : "Confirm & serve"}
        </button>
        <div className="ta-row">
          <button className="ta-ghost" disabled={busy} onClick={onCancel}>Cancel</button>
          <span className={secs <= 20 ? "ta-timer low" : "ta-timer"}>Confirm within {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</span>
        </div>
      </div>
    </section>
  );
}

function Success({ d, onNext }: { d: Done; onNext: () => void }) {
  useEffect(() => { const t = setTimeout(onNext, 9000); return () => clearTimeout(t); }, [onNext]);
  const free = d.studentPaysCents === 0;
  return (
    <section className="ta-pane ta-done">
      <div className="ta-burst" aria-hidden="true">
        <span className="ta-ring" /><span className="ta-ring r2" />
        <svg viewBox="0 0 80 80" width="96" height="96"><circle cx="40" cy="40" r="38" className="bg" /><path d="M24 41 l11 11 22 -24" className="chk" /></svg>
      </div>
      <p className="ta-kicker">Redeemed</p>
      <h1 className="ta-h1 center">Serve {d.student?.firstName ?? "the student"}<br /><span>a {d.coffee}</span></h1>
      <p className={free ? "ta-pill free" : "ta-pill"}>{free ? "Nothing to collect · it’s free" : `Collect ${formatLkr(d.studentPaysCents)}`}</p>
      <p className="ta-receipt">Receipt <b>{d.ref}</b> · {d.outlet}</p>
      <button className="ta-btn" onClick={onNext}>Scan next student</button>
      <div className="ta-auto" aria-hidden="true"><i /></div>
    </section>
  );
}

function Problem({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return (
    <section className="ta-pane ta-problem">
      <div className="ta-x" aria-hidden="true">!</div>
      <h1 className="ta-h1 center">{title}</h1>
      <p className="ta-p center">{message}</p>
      <button className="ta-btn" onClick={onRetry}>Scan again</button>
    </section>
  );
}
