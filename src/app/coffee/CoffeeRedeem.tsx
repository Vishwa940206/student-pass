"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { api, ApiFailure, formatLkr } from "@/lib/client";

interface State {
  available: boolean; message?: string;
  partner: string; institution: string; sponsored: boolean;
  used: { week: number; month: number; year: number }; limits: { week: number; month: number; year: number };
  eligible: boolean; blockedMessage: string | null; hasCoupon: boolean;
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
      <div className="coffee-head">
        <span className="eyebrow">{s.partner} × {s.institution}</span>
        <h1 className="h-sec page-title" style={{ margin: 0 }}>Coffee Redeem.</h1>
        <p className="muted" style={{ margin: 0 }}>
          {s.sponsored
            ? <>One free coffee a week, on {s.institution}.</>
            : <>One coffee a week at {s.coffee ? `${Math.round((s.coffee.discountCents / s.coffee.priceCents) * 100)}%` : "25%"} off.</>}
        </p>
      </div>

      <div className="coffee-grid">
        <div className="card coffee-qr-card">
          {success ? <Success r={success} onDone={() => { setSuccess(null); load(); }} />
            : !s.eligible ? <Waiting message={s.blockedMessage ?? ""} />
            : !s.hasCoupon ? <Waiting message="No coffee coupons are available for your university right now. Please check back soon." />
            : <LiveCoupon state={s} onRedeemed={(r) => { setSuccess(r); }} reload={load} />}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {s.coffee && (
            <div className="card panel">
              <h2 className="h-card">Your coffee</h2>
              <div className="coffee-bill">
                <div><span>{s.coffee.name}</span><b>{formatLkr(s.coffee.priceCents)}</b></div>
                <div><span>{s.partner} discount</span><b>− {formatLkr(s.coffee.discountCents)}</b></div>
                {s.sponsored && <div><span>Paid by {s.institution}</span><b>− {formatLkr(s.coffee.priceCents - s.coffee.discountCents)}</b></div>}
                <div className="total"><span>You pay</span><b>{s.coffee.youPayCents === 0 ? "Free" : formatLkr(s.coffee.youPayCents)}</b></div>
              </div>
            </div>
          )}
          <div className="card panel">
            <h2 className="h-card">Your allowance</h2>
            <div className="kpis" style={{ marginBottom: 0 }}>
              <div className="stat"><span className="tiny">This week</span><b>{s.used.week}/{s.limits.week}</b></div>
              <div className="stat"><span className="tiny">This month</span><b>{s.used.month}/{s.limits.month}</b></div>
              <div className="stat"><span className="tiny">This year</span><b>{s.used.year}/{s.limits.year}</b></div>
            </div>
          </div>
          <div className="card panel">
            <h2 className="h-card">History</h2>
            {s.history.length === 0 ? <p className="muted" style={{ margin: 0 }}>No coffees yet. Your first one is waiting.</p> : s.history.map((h) => (
              <div key={h.ref} className="list-row">
                <div><b>{h.coffee}</b><div className="meta">{h.outlet} · {when(h.at)} · {h.ref}</div></div>
                <div style={{ textAlign: "right" }}><span className="pill-ok">Redeemed ✓</span><div className="meta">{h.youPaidCents ? `You paid ${formatLkr(h.youPaidCents)}` : "Free"}</div></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Waiting({ message }: { message: string }) {
  return (
    <div className="coffee-wait">
      <div className="coffee-cup" aria-hidden="true">☕</div>
      <h2 className="h-card" style={{ margin: 0 }}>Not available right now</h2>
      <p className="muted" style={{ margin: 0 }}>{message}</p>
    </div>
  );
}

function Success({ r, onDone }: { r: State["history"][number]; onDone: () => void }) {
  return (
    <div className="coffee-wait">
      <div className="coffee-done" aria-hidden="true">✓</div>
      <h2 className="h-card" style={{ margin: 0 }}>Enjoy your coffee!</h2>
      <p className="muted" style={{ margin: 0 }}>{r.coffee} redeemed at {r.outlet} · {when(r.at)}<br />Receipt {r.ref} · {r.youPaidCents ? `you paid ${formatLkr(r.youPaidCents)}` : "free"}</p>
      <button className="btn btn-ghost" onClick={onDone}>Done</button>
    </div>
  );
}

/** Fetches a new 60-second QR token whenever the last one runs out; watches for the redemption. */
function LiveCoupon({ state, onRedeemed, reload }: { state: State; onRedeemed: (r: State["history"][number]) => void; reload: () => Promise<State | null> }) {
  const [svg, setSvg] = useState("");
  const [exp, setExp] = useState(0);
  const [secs, setSecs] = useState(60);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(true);
  const seen = useRef(state.history[0]?.ref ?? null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const refresh = () => {
      if (document.hidden) { timer = setTimeout(refresh, 1000); return; } // don't burn tokens in the background
      setRefreshing(true);
      api<{ token: string; expiresAt: string }>("/coffee/qr", { method: "POST" })
        .then(async (t) => {
          const qr = await QRCode.toString(t.token, { type: "svg", errorCorrectionLevel: "M", margin: 0 });
          if (cancelled) return;
          const e = Date.parse(t.expiresAt);
          setSvg(qr); setExp(e); setError(null); setRefreshing(false);
          timer = setTimeout(refresh, Math.max(500, e - Date.now() + 150));
        })
        .catch((e: ApiFailure) => {
          if (cancelled) return;
          setRefreshing(false); setError(e.message);
          if (e.code === "LIMIT" || e.code === "NO_COUPONS") { reload(); return; }
          timer = setTimeout(refresh, 5000);
        });
    };
    refresh();
    const vis = () => { if (!document.hidden && Date.now() > exp - 1000) { clearTimeout(timer); refresh(); } };
    document.addEventListener("visibilitychange", vis);
    return () => { cancelled = true; clearTimeout(timer); document.removeEventListener("visibilitychange", vis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const i = setInterval(() => setSecs(Math.max(0, Math.ceil((exp - Date.now()) / 1000))), 250);
    return () => clearInterval(i);
  }, [exp]);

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
      <span style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}><span className="status-dot" />Your free coffee is ready</span>
      <div className="qr-wrap coffee-qr">
        <svg className="ring" viewBox="0 0 250 250" aria-hidden="true">
          <circle cx="125" cy="125" r="120" stroke="rgba(127,127,140,.25)" />
          <circle className="ring-c" cx="125" cy="125" r="120" strokeLinecap="round" style={{ strokeDasharray: `${((RING * secs) / 60).toFixed(1)} ${RING.toFixed(1)}` }} />
        </svg>
        <div className="qr-box" role="img" aria-label="Your coffee QR code" style={{ opacity: refreshing && !svg ? 0.2 : 1 }} dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      <div className="coffee-timer" aria-live="polite">
        {refreshing ? "Refreshing…" : <>New code in <b>0:{String(secs).padStart(2, "0")}</b></>}
      </div>
      {error && <div className="form-error" style={{ width: "100%" }}>{error}</div>}
      <p className="coffee-instr">Show this QR code to {state.partner} staff to redeem your {state.coffee?.youPayCents === 0 ? "free " : ""}coffee.</p>
      <p className="tiny muted" style={{ margin: 0, textAlign: "center" }}>The code changes every 60 seconds, so screenshots won’t work.</p>
    </div>
  );
}
