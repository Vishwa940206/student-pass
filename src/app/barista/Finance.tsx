"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ApiFailure, formatLkr, toast } from "@/lib/client";
import { PRESETS, colomboToday, type Filters, type Preset } from "./useFilters";

export interface Meta {
  viewer: "partner-admin" | "institution" | "platform"; partner: string;
  locations: { id: string; name: string }[]; institutions: { id: string; name: string; shortName: string; sponsored: boolean }[];
  canUpload: boolean; canFinalize: boolean; canRecordPayments: boolean; canConfirmPayments: boolean; encryption: boolean;
}
type Status = "PENDING" | "PARTIALLY_PAID" | "PAID" | "DISPUTED";
const STATUS: Record<Status, [string, string]> = { PENDING: ["Pending", "warn"], PARTIALLY_PAID: ["Partially paid", "warn"], PAID: ["Paid", "good"], DISPUTED: ["Disputed", "bad"] };
export const StatusPill = ({ s }: { s: Status }) => <span className={`pill ${STATUS[s][1]}`}>{STATUS[s][0]}</span>;
const lkr = (c: number) => formatLkr(c);
const fmtDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmtMonth = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
/** Every day in the range, with zeros where nothing was redeemed. */
function series(from: string, to: string, days: { day: string; redemptions: number }[]) {
  const m = new Map(days.map((d) => [d.day, d.redemptions]));
  const out: { day: string; redemptions: number }[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`) && out.length < 400; t += 86400_000) {
    const day = new Date(t).toISOString().slice(0, 10); out.push({ day, redemptions: m.get(day) ?? 0 });
  }
  return out;
}
const when = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Loads JSON for a path; reloads when the path changes or `bump()` is called. */
export function useData<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!path) return;
    let off = false;
    api<T>(path).then((d) => { if (!off) { setData(d); setError(null); } }).catch((e: ApiFailure) => { if (!off) setError(e.message); });
    return () => { off = true; };
  }, [path, n]);
  return { data, error, bump: useCallback(() => setN((x) => x + 1), []) };
}

export function FilterBar({ f, meta, outlets = true, universities = true }: { f: Filters; meta: Meta; outlets?: boolean; universities?: boolean }) {
  return (
    <div className="cf-filters">
      <div className="field"><label htmlFor="cf-p">Period</label>
        <select className="select" id="cf-p" value={f.preset} onChange={(e) => f.setPreset(e.target.value as Preset)}>
          {PRESETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select></div>
      {f.preset === "custom" && <>
        <div className="field"><label htmlFor="cf-f">From</label><input className="input" id="cf-f" type="date" max={colomboToday()} value={f.custom.from} onChange={(e) => f.setCustom({ ...f.custom, from: e.target.value })} /></div>
        <div className="field"><label htmlFor="cf-t">To</label><input className="input" id="cf-t" type="date" max={colomboToday()} value={f.custom.to} onChange={(e) => f.setCustom({ ...f.custom, to: e.target.value })} /></div>
      </>}
      {universities && meta.viewer !== "institution" && (
        <div className="field"><label htmlFor="cf-u">University</label>
          <select className="select" id="cf-u" value={f.institutionId} onChange={(e) => f.setInstitutionId(e.target.value)}>
            <option value="">All universities</option>
            {meta.institutions.map((i) => <option key={i.id} value={i.id}>{i.name}{i.sponsored ? " (pays)" : ""}</option>)}
          </select></div>
      )}
      {outlets && (
        <div className="field"><label htmlFor="cf-o">Outlet</label>
          <select className="select" id="cf-o" value={f.locationId} onChange={(e) => f.setLocationId(e.target.value)}>
            <option value="">All outlets</option>
            {meta.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select></div>
      )}
    </div>
  );
}

export function Exports({ f, kinds }: { f: Filters; kinds: [string, string][] }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {kinds.map(([k, l]) => (
        <span key={k} style={{ display: "inline-flex", gap: 4 }}>
          <a className="btn btn-ghost btn-sm" href={`/api/v1/coffee/reports/${k}?format=xlsx&${f.qs}`}>{l} · Excel</a>
          <a className="btn btn-ghost btn-sm" href={`/api/v1/coffee/reports/${k}?format=csv&${f.qs}`}>CSV</a>
        </span>
      ))}
    </div>
  );
}

interface Overview {
  coupons: { total: number; available: number; assigned: number; used: number; expired: number };
  range: { redemptions: number; grossCents: number; discountCents: number; institutionPayableCents: number; studentPaidCents: number };
  daily: { day: string; redemptions: number; grossCents: number }[];
  byInstitution: { institutionId: string; name: string; redemptions: number; grossCents: number }[];
  byOutlet: { locationId: string; name: string; redemptions: number; grossCents: number }[];
  balance: { owedCents: number; paidCents: number; confirmedCents: number; outstandingCents: number };
  balances: { institutionId: string; institution: string; owedCents: number; paidCents: number; outstandingCents: number }[];
}

export function OverviewPanel({ f, meta }: { f: Filters; meta: Meta }) {
  const { data: o, error } = useData<Overview>(`/coffee/overview?${f.qs}`);
  const inst = meta.viewer === "institution";
  return (
    <>
      <FilterBar f={f} meta={meta} />
      {error && <div className="form-error">{error}</div>}
      {!o ? <p className="muted">Loading…</p> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {!inst && (
            <div className="card panel cf-owed">
              <h3 className="h-card" style={{ margin: 0 }}>What universities pay {meta.partner}</h3>
              <p className="tiny muted" style={{ margin: "4px 0 10px" }}>Students get their coffee free. For every coffee, {meta.partner} gives the discount and the university pays the rest of the price to {meta.partner}.</p>
              {o.balances.length === 0 ? <p className="muted" style={{ margin: 0 }}>No coffees billed to a university yet.</p> : o.balances.map((b) => (
                <div key={b.institutionId} className="list-row">
                  <div><b>{b.institution} pays {meta.partner}</b><div className="meta">Owed {lkr(b.owedCents)} · paid {lkr(b.paidCents)} (all time)</div></div>
                  <div style={{ textAlign: "right" }}><b style={{ fontSize: 18 }}>{lkr(b.outstandingCents)}</b><div className="tiny muted">still to pay</div></div>
                </div>
              ))}
            </div>
          )}
          <div className="kpis">
            <div className="stat"><span className="tiny">Coffees redeemed</span><b>{o.range.redemptions}</b></div>
            <div className="stat"><span className="tiny">Coffee value</span><b>{lkr(o.range.grossCents)}</b></div>
            <div className="stat"><span className="tiny">{meta.partner} discount</span><b>{lkr(o.range.discountCents)}</b></div>
            <div className="stat"><span className="tiny">{inst ? "You owe (this period)" : "Payable by universities"}</span><b>{lkr(o.range.institutionPayableCents)}</b></div>
            {!inst && <div className="stat"><span className="tiny">Paid by students at the till</span><b>{lkr(o.range.studentPaidCents)}</b></div>}
          </div>
          <div className="kpis">
            <div className="stat"><span className="tiny">Total owed (all time)</span><b>{lkr(o.balance.owedCents)}</b></div>
            <div className="stat"><span className="tiny">{inst ? "Paid so far" : "Payments recorded"}</span><b>{lkr(o.balance.paidCents)}</b>{!inst && <span className="tiny">{lkr(o.balance.confirmedCents)} confirmed received</span>}</div>
            <div className="stat" style={{ background: o.balance.outstandingCents > 0 ? "color-mix(in oklab, var(--sun) 28%, var(--surface))" : undefined }}><span className="tiny">Outstanding balance</span><b>{lkr(o.balance.outstandingCents)}</b></div>
          </div>
          <div className="kpis">
            <div className="stat"><span className="tiny">Coupons uploaded</span><b>{o.coupons.total}</b></div>
            <div className="stat"><span className="tiny">Available</span><b>{o.coupons.available}</b></div>
            <div className="stat"><span className="tiny">Held by a student</span><b>{o.coupons.assigned}</b></div>
            <div className="stat"><span className="tiny">Redeemed</span><b>{o.coupons.used}</b></div>
            <div className="stat"><span className="tiny">Expired / void</span><b>{o.coupons.expired}</b></div>
          </div>
          <div className="panel-grid">
            <div className="card panel">
              <h3 className="h-card">Coffees per day</h3>
              {o.daily.length === 0 ? <p className="muted" style={{ margin: 0 }}>No redemptions in this period.</p> : (
                <>
                  <div className="cf-bars" role="img" aria-label="Coffees redeemed per day">
                    {series(f.from, f.to, o.daily).map((d) => <span key={d.day} title={`${fmtDay(d.day)}: ${d.redemptions}`} style={{ height: d.redemptions ? `${Math.max(4, (d.redemptions / Math.max(...o.daily.map((x) => x.redemptions))) * 100)}%` : "2px", opacity: d.redemptions ? 0.85 : 0.15 }} />)}
                  </div>
                  <div className="tiny muted" style={{ display: "flex", justifyContent: "space-between" }}><span>{fmtDay(f.from)}</span><span>{fmtDay(f.to)}</span></div>
                </>
              )}
            </div>
            <div className="card panel">
              <h3 className="h-card">{inst ? "By outlet" : "By university"}</h3>
              {(inst ? o.byOutlet : o.byInstitution).length === 0 ? <p className="muted" style={{ margin: 0 }}>Nothing yet.</p>
                : (inst ? o.byOutlet.map((b) => ({ k: b.locationId, ...b })) : o.byInstitution.map((b) => ({ k: b.institutionId, ...b }))).map((b) => (
                  <div key={b.k} className="list-row"><div><b>{b.name}</b><div className="meta">{lkr(b.grossCents)} coffee value</div></div><b>{b.redemptions}</b></div>
                ))}
              {!inst && o.byOutlet.length > 0 && <>
                <h3 className="h-card" style={{ marginTop: 14 }}>By outlet</h3>
                {o.byOutlet.map((b) => <div key={b.locationId} className="list-row"><div><b>{b.name}</b><div className="meta">{lkr(b.grossCents)} coffee value</div></div><b>{b.redemptions}</b></div>)}
              </>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface DayRow { institutionId: string; institution: string; day: string; redemptions: number; grossCents: number; discountCents: number; payableCents: number; adjustmentsCents: number; owedCents: number; paidCents: number; remainingCents: number; status: Status; finalized: boolean; finalizedBy: string | null; disputeNote: string | null }
interface MonthRow { institutionId: string; institution: string; month: string; days: number; redemptions: number; grossCents: number; discountCents: number; payableCents: number; adjustmentsCents: number; owedCents: number; paidCents: number; remainingCents: number; status: Status }
interface Payment { id: string; institution: { name: string }; amountCents: number; paidOn: string; reference: string; note: string | null; recordedByName: string; confirmedAt: string | null; confirmedByName: string | null }
interface Balance { institutionId: string; institution: string; owedCents: number; paidCents: number; outstandingCents: number }

export function SettlementPanel({ f, meta }: { f: Filters; meta: Meta }) {
  const [view, setView] = useState<"day" | "month">("day");
  const s = useData<{ days: DayRow[]; months: MonthRow[]; balances: Balance[] }>(`/coffee/settlements?${f.qs}`);
  const p = useData<{ payments: Payment[] }>(`/coffee/payments?${f.institutionId ? `institutionId=${f.institutionId}` : ""}`);
  const reload = () => { s.bump(); p.bump(); };
  const inst = meta.viewer === "institution";
  const today = colomboToday();
  const act = async (path: string, json: unknown, ok: string) => {
    try { await api(path, { method: "POST", json }); toast(ok); reload(); } catch (e) { toast((e as Error).message); }
  };
  const finalize = (d: DayRow) => window.confirm(`Finalise ${fmtDay(d.day)} for ${d.institution}?\n\n${d.redemptions} coffees · ${lkr(d.payableCents)} payable.\nThe figures will be locked; later corrections are added as adjustments.`)
    && act("/coffee/settlements/finalize", { institutionId: d.institutionId, day: d.day }, "Day finalised and locked");
  const dispute = (d: DayRow) => {
    if (d.status === "DISPUTED") return act("/coffee/settlements/dispute", { institutionId: d.institutionId, day: d.day, note: null }, "Dispute resolved");
    const note = window.prompt(`What’s wrong with ${fmtDay(d.day)}?`);
    if (note && note.trim().length >= 3) act("/coffee/settlements/dispute", { institutionId: d.institutionId, day: d.day, note: note.trim() }, "Marked as disputed");
  };
  const adjust = (d: DayRow) => {
    const amt = window.prompt(`Adjustment for ${fmtDay(d.day)} in LKR.\nPositive adds to what ${d.institution} owes, negative reduces it (e.g. -1000).`);
    if (!amt) return;
    const n = Number(amt.replace(/,/g, ""));
    if (!Number.isFinite(n) || n === 0) return toast("Enter an amount like 1000 or -1000");
    const reason = window.prompt("Reason (kept in the audit log)");
    if (reason && reason.trim().length >= 3) act("/coffee/settlements/adjust", { institutionId: d.institutionId, day: d.day, amountCents: Math.round(n * 100), reason: reason.trim() }, "Adjustment added");
  };
  const totals = s.data?.days.reduce((a, d) => ({ n: a.n + d.redemptions, g: a.g + d.grossCents, disc: a.disc + d.discountCents, pay: a.pay + d.owedCents, paid: a.paid + d.paidCents, rem: a.rem + d.remainingCents }), { n: 0, g: 0, disc: 0, pay: 0, paid: 0, rem: 0 });

  return (
    <>
      <FilterBar f={f} meta={meta} outlets={false} />
      {s.error && <div className="form-error">{s.error}</div>}
      {s.data && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="kpis">
            <div className="stat"><span className="tiny">Coffees (period)</span><b>{totals!.n}</b></div>
            <div className="stat"><span className="tiny">Coffee value</span><b>{lkr(totals!.g)}</b></div>
            <div className="stat"><span className="tiny">{meta.partner} discount (25%)</span><b>{lkr(totals!.disc)}</b></div>
            <div className="stat"><span className="tiny">{inst ? "Owed to " + meta.partner : "Owed by universities"} (75% + adjustments)</span><b>{lkr(totals!.pay)}</b></div>
            <div className="stat"><span className="tiny">Paid</span><b>{lkr(totals!.paid)}</b></div>
            <div className="stat"><span className="tiny">Remaining (period)</span><b>{lkr(totals!.rem)}</b></div>
          </div>
          {s.data.balances.length > 0 && (
            <div className="card panel">
              <h3 className="h-card">Outstanding balance (all time)</h3>
              {s.data.balances.map((b) => (
                <div key={b.institutionId} className="list-row">
                  <div><b>{b.institution}</b><div className="meta">Owed {lkr(b.owedCents)} · paid {lkr(b.paidCents)}</div></div>
                  <b>{lkr(b.outstandingCents)}</b>
                </div>
              ))}
            </div>
          )}
          <div className="card panel">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <h3 className="h-card" style={{ margin: 0 }}>{view === "day" ? "Daily settlement" : "Monthly settlement"}</h3>
              <div style={{ display: "flex", gap: 6 }}>
                <button className="chip" aria-pressed={view === "day"} onClick={() => setView("day")}>Daily</button>
                <button className="chip" aria-pressed={view === "month"} onClick={() => setView("month")}>Monthly</button>
              </div>
            </div>
            {(view === "day" ? s.data.days : s.data.months).length === 0 ? <p className="muted">No university-paid coffees in this period.</p> : (
              <div className="cf-table-wrap">
                <table className="gradebook">
                  <thead><tr>
                    <th>{view === "day" ? "Day" : "Month"}</th>{!inst && <th>University</th>}<th className="num">Coffees</th><th className="num">Value</th><th className="num">Discount</th><th className="num">Payable</th><th className="num">Adj.</th><th className="num">Paid</th><th className="num">Remaining</th><th>Status</th>{view === "day" && <th />}
                  </tr></thead>
                  <tbody>
                    {view === "day" ? s.data.days.map((d) => (
                      <tr key={d.institutionId + d.day}>
                        <td>{fmtDay(d.day)}{d.finalized && <div className="tiny muted">🔒 Finalised{d.finalizedBy ? ` by ${d.finalizedBy}` : ""}</div>}{d.disputeNote && <div className="tiny">“{d.disputeNote}”</div>}</td>
                        {!inst && <td>{d.institution}</td>}
                        <td className="num">{d.redemptions}</td><td className="num">{lkr(d.grossCents)}</td><td className="num">{lkr(d.discountCents)}</td><td className="num">{lkr(d.payableCents)}</td>
                        <td className="num">{d.adjustmentsCents ? lkr(d.adjustmentsCents) : "—"}</td><td className="num">{lkr(d.paidCents)}</td><td className="num"><b>{lkr(d.remainingCents)}</b></td>
                        <td><StatusPill s={d.status} /></td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {!d.finalized && meta.canFinalize && d.day < today && <button className="btn btn-primary btn-sm" onClick={() => finalize(d)}>Finalise</button>}{" "}
                          {!d.finalized && <button className="btn btn-ghost btn-sm" onClick={() => dispute(d)}>{d.status === "DISPUTED" ? "Resolve" : "Dispute"}</button>}
                          {d.finalized && meta.canFinalize && <button className="btn btn-ghost btn-sm" onClick={() => adjust(d)}>Adjust</button>}
                        </td>
                      </tr>
                    )) : s.data.months.map((m) => (
                      <tr key={m.institutionId + m.month}>
                        <td>{fmtMonth(m.month)}<div className="tiny muted">{m.days} day{m.days === 1 ? "" : "s"}</div></td>{!inst && <td>{m.institution}</td>}
                        <td className="num">{m.redemptions}</td><td className="num">{lkr(m.grossCents)}</td><td className="num">{lkr(m.discountCents)}</td><td className="num">{lkr(m.payableCents)}</td>
                        <td className="num">{m.adjustmentsCents ? lkr(m.adjustmentsCents) : "—"}</td><td className="num">{lkr(m.paidCents)}</td><td className="num"><b>{lkr(m.remainingCents)}</b></td><td><StatusPill s={m.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="tiny muted" style={{ margin: 0 }}>Payments are applied to the oldest days first. Today stays open until midnight; past days can be finalised after review.</p>
            <Exports f={f} kinds={[["daily", "Daily"], ["monthly", "Monthly"]]} />
          </div>
          <PaymentsCard meta={meta} payments={p.data?.payments ?? []} reload={reload} f={f} />
        </div>
      )}
    </>
  );
}

function PaymentsCard({ meta, payments, reload, f }: { meta: Meta; payments: Payment[]; reload: () => void; f: Filters }) {
  const [busy, setBusy] = useState(false);
  const sponsors = meta.institutions.filter((i) => i.sponsored);
  return (
    <div className="panel-grid">
      {meta.canRecordPayments && (
        <form className="card panel" onSubmit={async (e) => {
          e.preventDefault(); const form = e.currentTarget; const d = new FormData(form);
          setBusy(true);
          try {
            await api("/coffee/payments", { method: "POST", json: {
              institutionId: (d.get("institutionId") as string) || undefined,
              amountCents: Math.round(Number(String(d.get("amount")).replace(/,/g, "")) * 100),
              paidOn: d.get("paidOn"), reference: String(d.get("reference")).trim(), note: String(d.get("note") ?? "").trim() || null,
            } });
            form.reset(); toast("Payment recorded"); reload();
          } catch (err) { toast((err as Error).message); } finally { setBusy(false); }
        }}>
          <h3 className="h-card">Record a payment to {meta.partner}</h3>
          {meta.viewer === "platform" && (
            <div className="field"><label htmlFor="pm-i">University</label>
              <select className="select" id="pm-i" name="institutionId" required>{sponsors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></div>
          )}
          <div className="form-grid">
            <div className="field"><label htmlFor="pm-a">Amount (LKR)</label><input className="input" id="pm-a" name="amount" inputMode="decimal" required pattern="[0-9,]+(\.[0-9]{1,2})?" placeholder="75,000" /></div>
            <div className="field"><label htmlFor="pm-d">Paid on</label><input className="input" id="pm-d" name="paidOn" type="date" required max={colomboToday()} defaultValue={colomboToday()} /></div>
          </div>
          <div className="field"><label htmlFor="pm-r">Bank / cheque reference</label><input className="input" id="pm-r" name="reference" required minLength={2} maxLength={100} /></div>
          <div className="field"><label htmlFor="pm-n">Note (optional)</label><input className="input" id="pm-n" name="note" maxLength={500} /></div>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Record payment"}</button>
        </form>
      )}
      <div className="card panel" style={meta.canRecordPayments ? undefined : { gridColumn: "1 / -1" }}>
        <h3 className="h-card">Payment history</h3>
        {payments.length === 0 ? <p className="muted" style={{ margin: 0 }}>No payments yet.</p> : payments.map((p) => (
          <div key={p.id} className="list-row">
            <div><b>{lkr(p.amountCents)}</b> · {p.institution.name}<div className="meta">{fmtDay(p.paidOn)} · ref {p.reference} · recorded by {p.recordedByName}{p.note ? ` · ${p.note}` : ""}</div></div>
            <div style={{ textAlign: "right" }}>
              {p.confirmedAt ? <span className="pill good" title={`by ${p.confirmedByName} ${when(p.confirmedAt)}`}>Received ✓</span> : meta.canConfirmPayments
                ? <button className="btn btn-primary btn-sm" onClick={async () => { try { await api(`/coffee/payments/${p.id}/confirm`, { method: "POST" }); toast("Marked as received"); reload(); } catch (e) { toast((e as Error).message); } }}>Confirm received</button>
                : <span className="pill warn">Awaiting {/* café */}confirmation</span>}
            </div>
          </div>
        ))}
        <Exports f={f} kinds={[["payments", "Payments"]]} />
      </div>
    </div>
  );
}

interface Red { id: string; ref: string; createdAt: string; productName: string; priceCents: number; discountCents: number; payableCents: number; payer: "INSTITUTION" | "STUDENT"; staffName: string; settlementId: string | null; scanDistanceM: number | null; institution: { name: string }; location: { name: string }; student: { studentNumber: string; user: { name: string } }; code?: string }

export function RedemptionsPanel({ f, meta }: { f: Filters; meta: Meta }) {
  const { data, error } = useData<{ redemptions: Red[] }>(`/coffee/redemptions?${f.qs}`);
  const inst = meta.viewer === "institution";
  return (
    <>
      <FilterBar f={f} meta={meta} />
      {error && <div className="form-error">{error}</div>}
      <div className="card panel">
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <h3 className="h-card" style={{ margin: 0 }}>{data ? `${data.redemptions.length}${data.redemptions.length === 200 ? "+" : ""} redemptions` : "Redemptions"}</h3>
          <Exports f={f} kinds={[["redemptions", "All redemptions"]]} />
        </div>
        {!data ? <p className="muted">Loading…</p> : data.redemptions.length === 0 ? <p className="muted">No redemptions in this period.</p> : (
          <div className="cf-table-wrap">
            <table className="gradebook">
              <thead><tr><th>When</th><th>Student</th>{!inst && <th>University</th>}<th>Outlet</th><th title="How far the till phone was from the outlet’s saved location">Phone at outlet</th><th>Coffee</th><th className="num">Price</th><th className="num">Discount</th><th className="num">Payable</th><th>Paid by</th>{!inst && <th>Coupon</th>}<th>Ref</th></tr></thead>
              <tbody>
                {data.redemptions.map((r) => (
                  <tr key={r.id}>
                    <td>{when(r.createdAt)}</td><td>{r.student.user.name}<div className="tiny muted">{r.student.studentNumber}</div></td>{!inst && <td>{r.institution.name}</td>}
                    <td>{r.location.name}<div className="tiny muted">{r.staffName}</div></td><td>{r.scanDistanceM == null ? <span className="tiny muted">Not checked</span> : <span className="pill good">📍 {r.scanDistanceM >= 1000 ? `${(r.scanDistanceM / 1000).toFixed(1)} km` : `${r.scanDistanceM} m`}</span>}</td><td>{r.productName}</td>
                    <td className="num">{lkr(r.priceCents)}</td><td className="num">{lkr(r.discountCents)}</td><td className="num">{lkr(r.payableCents)}</td>
                    <td>{r.payer === "INSTITUTION" ? <span className="pill good">University</span> : <span className="pill">Student</span>}</td>{!inst && <td><code>{r.code}</code></td>}<td><code>{r.ref}</code>{r.settlementId && <span title="In a finalised settlement"> 🔒</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

interface Audit { id: string; actorName: string; action: string; detail: Record<string, unknown> | null; createdAt: string }
const ACTION: Record<string, string> = {
  "coupons.import": "Uploaded coupons", "price.create": "Added a coffee price", "price.update": "Changed a coffee price", "payment.record": "Recorded a payment",
  "payment.confirm": "Confirmed a payment received", "settlement.finalize": "Finalised a day", "settlement.dispute": "Disputed a day", "settlement.resolve": "Resolved a dispute",
  "settlement.adjust": "Added an adjustment", "report.export": "Downloaded a report", "programme.setup": "Changed programme setup",
};
export function ActivityPanel() {
  const { data } = useData<{ audit: Audit[] }>("/coffee/audit");
  const summary = (a: Audit) => {
    const d = a.detail ?? {};
    if (a.action === "coupons.import") return `${d.fileName}: ${d.imported} imported, ${d.duplicates} duplicates, ${d.invalid} invalid`;
    if (a.action.startsWith("price.")) { const b = d.before as { priceCents?: number } | undefined, x = (d.after ?? d) as { name?: string; priceCents?: number }; return `${x.name ?? ""} ${b?.priceCents != null ? `${lkr(b.priceCents)} → ` : ""}${x.priceCents != null ? lkr(x.priceCents) : ""}`; }
    if (a.action.startsWith("payment.")) return `${lkr(Number(d.amountCents ?? 0))}${d.reference ? ` · ref ${d.reference}` : ""}`;
    if (a.action === "settlement.adjust") return `${d.day}: ${lkr(Number(d.amountCents ?? 0))} · ${d.reason}`;
    if (a.action.startsWith("settlement.")) return `${d.day}${d.note ? ` · “${d.note}”` : ""}`;
    if (a.action === "report.export") return `${d.kind} (${d.format}) ${d.from} to ${d.to}`;
    return "";
  };
  return (
    <div className="card panel">
      <h3 className="h-card">Activity log</h3>
      {!data ? <p className="muted">Loading…</p> : data.audit.length === 0 ? <p className="muted">Nothing yet.</p> : data.audit.map((a) => (
        <div key={a.id} className="list-row"><div><b>{ACTION[a.action] ?? a.action}</b><div className="meta">{summary(a)}</div></div><div className="meta" style={{ textAlign: "right" }}>{a.actorName}<br />{when(a.createdAt)}</div></div>
      ))}
    </div>
  );
}
