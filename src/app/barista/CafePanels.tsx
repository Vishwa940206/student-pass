"use client";
import { useRef, useState } from "react";
import { api, ApiFailure, formatLkr, toast } from "@/lib/client";
import { Scanner } from "@/app/pos/PosTill";
import { useData, type Meta } from "./Finance";
import { getFix } from "@/lib/geo-client";

const here = async () => { const f = await getFix(); return f && { lat: f.lat, lng: f.lng, accuracy: f.accuracy }; };

interface Summary { total: number; valid: number; duplicates: number; invalid: number; byInstitution: { institutionId: string; name: string; count: number }[]; issues: { index: number; code?: string; reason: string }[] }
interface Stock { institutionId: string; name: string; AVAILABLE: number; ASSIGNED: number; USED: number; EXPIRED: number; VOID: number }
interface Import { id: string; fileName: string; uploadedByName: string; total: number; imported: number; duplicates: number; invalid: number; createdAt: string }
const when = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<coupons university="Inspire College">
  <coupon>
    <code>BRS-7Q2K-91XA</code>
    <category>Standard coffee</category>   <!-- optional -->
    <discount>25</discount>                <!-- optional, % -->
    <expiry>2027-06-30</expiry>            <!-- optional -->
  </coupon>
  <coupon code="BRS-7Q2K-91XB" university="APIIT" />
</coupons>`;

export function CouponsPanel({ meta }: { meta: Meta }) {
  const stock = useData<{ stock: Stock[]; imports: Import[] }>("/coffee/coupons");
  const [file, setFile] = useState<{ name: string; xml: string } | null>(null);
  const [def, setDef] = useState("");
  const [preview, setPreview] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const [drag, setDrag] = useState(false);
  const pick = async (f: File) => {
    if (f.size > 4 * 1024 * 1024) { toast("The file is larger than 4 MB. Split it into smaller files."); if (input.current) input.current.value = ""; return; }
    if (!/\.xml$/i.test(f.name) && !/xml/.test(f.type)) { toast("Please choose an .xml file"); return; }
    const next = { name: f.name, xml: await f.text() }; setFile(next); check(next);
  };
  const reset = () => { setFile(null); setPreview(null); if (input.current) input.current.value = ""; };
  const check = async (f = file, d = def) => {
    if (!f) return;
    setBusy(true); setPreview(null);
    try { setPreview(await api<Summary>("/coffee/coupons/preview", { method: "POST", json: { xml: f.xml, fileName: f.name, institutionId: d || null } })); }
    catch (e) { toast((e as ApiFailure).message); } finally { setBusy(false); }
  };
  const doImport = async () => {
    if (!file || !preview?.valid) return;
    if (!window.confirm(`Import ${preview.valid} coupons? Duplicates and invalid codes are skipped.`)) return;
    setBusy(true);
    try {
      const r = await api<{ import: Import }>("/coffee/coupons/import", { method: "POST", json: { xml: file.xml, fileName: file.name, institutionId: def || null } });
      toast(`${r.import.imported} coupons imported`); reset(); stock.bump();
    } catch (e) { toast((e as ApiFailure).message); } finally { setBusy(false); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {!meta.encryption && <div className="status-banner pending">Coupon uploads are switched off until the server’s encryption key (SETTINGS_ENCRYPTION_KEY) is set. Coupon codes are always stored encrypted.</div>}
      <div className="panel-grid">
        <div className="card panel">
          <h3 className="h-card">Upload coupon codes (XML)</h3>
          <p className="small muted" style={{ margin: 0 }}>You’ll see a preview first. Nothing is saved until you confirm, and the import is all-or-nothing.</p>
          <div className="field"><span className="cp-label">XML file</span>
            <label htmlFor="cp-file" className={`cp-drop${drag ? " is-drag" : ""}${file ? " has-file" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) pick(f); }}>
              <span className="cp-drop-ic" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M12 18v-6 M9 14.5l3-3 3 3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              <span className="cp-drop-txt">
                {file ? <><b>{file.name}</b><small>Ready · choose another file to replace it</small></> : <><b>Choose an XML file</b><small>or drag it here · up to 4 MB</small></>}
              </span>
              <span className="cp-drop-btn">{file ? "Change" : "Browse"}</span>
              <input ref={input} className="sr" id="cp-file" type="file" accept=".xml,text/xml,application/xml" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); }} />
            </label></div>
          <div className="field"><label htmlFor="cp-def">University for codes without one</label>
            <select className="select" id="cp-def" value={def} onChange={(e) => { setDef(e.target.value); check(file, e.target.value); }}>
              <option value="">None: the file says which university</option>
              {meta.institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select></div>
          <details><summary className="small" style={{ cursor: "pointer" }}>Accepted format</summary><pre className="tiny" style={{ whiteSpace: "pre-wrap", background: "var(--surface-2)", padding: 12, borderRadius: 10 }}>{SAMPLE}</pre>
            <p className="tiny muted">The university can be its full or short name. Codes are 4–64 letters, digits, - _ or . and are matched without regard to case.</p></details>
        </div>
        <div className="card panel">
          <h3 className="h-card">Preview</h3>
          {busy && !preview ? <p className="muted">Checking the file…</p> : !preview ? <p className="muted" style={{ margin: 0 }}>Choose a file to see what will be imported.</p> : (
            <>
              <div className="kpis" style={{ marginBottom: 0 }}>
                <div className="stat"><span className="tiny">Codes found</span><b>{preview.total}</b></div>
                <div className="stat" style={{ background: "color-mix(in oklab, var(--mint) 25%, var(--surface))" }}><span className="tiny">Will import</span><b>{preview.valid}</b></div>
                <div className="stat"><span className="tiny">Duplicates</span><b>{preview.duplicates}</b></div>
                <div className="stat"><span className="tiny">Invalid</span><b>{preview.invalid}</b></div>
              </div>
              {preview.byInstitution.map((b) => <div key={b.institutionId} className="list-row"><span>{b.name}</span><b>{b.count}</b></div>)}
              {preview.issues.length > 0 && (
                <details><summary className="small" style={{ cursor: "pointer" }}>{preview.issues.length} skipped{preview.issues.length === 200 ? " (first 200)" : ""}</summary>
                  {preview.issues.map((i) => <div key={`${i.index}-${i.reason}`} className="tiny" style={{ padding: "4px 0" }}>#{i.index} {i.code ? <code>{i.code}</code> : null} {i.reason}</div>)}
                </details>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn btn-primary" disabled={busy || !preview.valid || !meta.encryption} onClick={doImport}>{busy ? "Importing…" : `Import ${preview.valid} coupons`}</button>
                <button className="btn btn-ghost" onClick={reset}>Cancel</button>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="card panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <h3 className="h-card" style={{ margin: 0 }}>Coupon stock by university</h3>
          <span style={{ display: "flex", gap: 6 }}><a className="btn btn-ghost btn-sm" href={`/api/v1/coffee/reports/stock?format=xlsx`}>Excel</a><a className="btn btn-ghost btn-sm" href={`/api/v1/coffee/reports/stock?format=csv`}>CSV</a></span>
        </div>
        {!stock.data ? <p className="muted">Loading…</p> : stock.data.stock.length === 0 ? <p className="muted" style={{ margin: 0 }}>No coupons uploaded yet.</p> : (
          <div className="cf-table-wrap"><table className="gradebook">
            <thead><tr><th>University</th><th className="num">Available</th><th className="num">Held by a student</th><th className="num">Redeemed</th><th className="num">Expired / void</th></tr></thead>
            <tbody>{stock.data.stock.map((s) => <tr key={s.institutionId}><td>{s.name}</td><td className="num"><b>{s.AVAILABLE}</b></td><td className="num">{s.ASSIGNED}</td><td className="num">{s.USED}</td><td className="num">{s.EXPIRED + s.VOID}</td></tr>)}</tbody>
          </table></div>
        )}
      </div>
      <CouponList meta={meta} />
      {stock.data && stock.data.imports.length > 0 && (
        <div className="card panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <h3 className="h-card" style={{ margin: 0 }}>Upload history</h3>
            <span style={{ display: "flex", gap: 6 }}><a className="btn btn-ghost btn-sm" href={`/api/v1/coffee/reports/imports?format=xlsx&from=2020-01-01`}>Excel</a><a className="btn btn-ghost btn-sm" href={`/api/v1/coffee/reports/imports?format=csv&from=2020-01-01`}>CSV</a></span>
          </div>
          {stock.data.imports.map((i) => (
            <div key={i.id} className="list-row"><div><b>{i.fileName}</b><div className="meta">{when(i.createdAt)} · {i.uploadedByName}</div></div>
              <div className="meta" style={{ textAlign: "right" }}><b>{i.imported}</b> imported<br />{i.duplicates} duplicates · {i.invalid} invalid</div></div>
          ))}
        </div>
      )}
    </div>
  );
}

interface CouponRow {
  id: string; code: string; status: "AVAILABLE" | "ASSIGNED" | "USED" | "EXPIRED" | "VOID"; expiresAt: string | null; uploadedAt: string;
  university: string; coffee: string | null; file: string; heldBy: string | null;
  redeemed: null | { at: string; ref: string; outlet: string; student: string; priceCents: number; payableCents: number };
}
const STATUS_LABEL: Record<CouponRow["status"], [string, string]> = {
  AVAILABLE: ["Not used", "pill"], ASSIGNED: ["Not used · on a student’s QR", "pill"], USED: ["Used", "pill good"], EXPIRED: ["Expired", "pill"], VOID: ["Void", "pill"],
};
const FILTERS: [string, string][] = [["", "All"], ["UNUSED", "Not used"], ["USED", "Used"], ["EXPIRED", "Expired"], ["VOID", "Void"]];

/** Every coupon, one row each: used or not, and where and by whom it was redeemed. */
function CouponList({ meta }: { meta: Meta }) {
  const [status, setStatus] = useState("");
  const [inst, setInst] = useState("");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const qs = new URLSearchParams({ ...(status && { status }), ...(inst && { institutionId: inst }), ...(search && { q: search }), page: String(page) }).toString();
  const { data, error } = useData<{ total: number; page: number; pageSize: number; coupons: CouponRow[] }>(`/coffee/coupons/list?${qs}`);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const d = (s: string) => new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" });
  return (
    <div className="card panel">
      <h3 className="h-card" style={{ margin: 0 }}>All coupons: used and not used</h3>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <div className="seg" role="group" aria-label="Coupon status">
          {FILTERS.map(([v, l]) => <button key={v} type="button" className={`btn btn-sm ${status === v ? "btn-primary" : "btn-ghost"}`} onClick={() => { setStatus(v); setPage(0); }}>{l}</button>)}
        </div>
        {meta.viewer !== "institution" && meta.institutions.length > 1 && (
          <select className="select" aria-label="University" value={inst} onChange={(e) => { setInst(e.target.value); setPage(0); }} style={{ maxWidth: 220 }}>
            <option value="">All universities</option>
            {meta.institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        )}
        <form style={{ display: "flex", gap: 6 }} onSubmit={(e) => { e.preventDefault(); setSearch(q.trim()); setPage(0); }}>
          <input className="input" aria-label="Find a coupon" placeholder="Full code or last 4" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 200 }} />
          <button className="btn btn-ghost btn-sm">Find</button>
          {search && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setQ(""); setSearch(""); setPage(0); }}>Clear</button>}
        </form>
      </div>
      {error && <div className="form-error">{error}</div>}
      {!data ? <p className="muted">Loading…</p> : data.coupons.length === 0 ? <p className="muted" style={{ margin: 0 }}>{search ? "No coupon matches that code." : "No coupons here."}</p> : (
        <>
          <p className="tiny muted" style={{ margin: 0 }}>{data.total.toLocaleString()} coupon{data.total === 1 ? "" : "s"} · codes show their last 4 characters</p>
          <div className="cf-table-wrap"><table className="gradebook">
            <thead><tr><th>Code</th><th>Status</th><th>University</th><th>Redeemed</th><th>Outlet</th><th>Student</th><th className="num">University pays</th><th>Expires</th><th>Uploaded</th></tr></thead>
            <tbody>{data.coupons.map((c) => (
              <tr key={c.id}>
                <td><code>{c.code}</code></td>
                <td><span className={STATUS_LABEL[c.status][1]}>{STATUS_LABEL[c.status][0]}</span></td>
                <td>{c.university}</td>
                <td>{c.redeemed ? <>{d(c.redeemed.at)}<div className="tiny muted"><code>{c.redeemed.ref}</code></div></> : "—"}</td>
                <td>{c.redeemed?.outlet ?? "—"}</td>
                <td>{c.redeemed?.student ?? c.heldBy ?? "—"}</td>
                <td className="num">{c.redeemed ? formatLkr(c.redeemed.payableCents) : "—"}</td>
                <td>{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"}</td>
                <td className="tiny">{d(c.uploadedAt)}<div className="muted">{c.file}</div></td>
              </tr>
            ))}</tbody>
          </table></div>
          {pages > 1 && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "flex-end" }}>
              <button className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>← Previous</button>
              <span className="tiny">Page {page + 1} of {pages}</span>
              <button className="btn btn-ghost btn-sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next →</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

interface Product { id: string; name: string; priceCents: number; isDefault: boolean; active: boolean }
export function PricesPanel() {
  const { data, bump } = useData<{ products: Product[] }>("/coffee/products");
  const save = async (path: string, method: string, json: unknown, ok: string) => { try { await api(path, { method, json }); toast(ok); bump(); } catch (e) { toast((e as Error).message); } };
  return (
    <div className="panel-grid">
      <form className="card panel" onSubmit={(e) => {
        e.preventDefault(); const f = new FormData(e.currentTarget); const form = e.currentTarget;
        save("/coffee/products", "POST", { name: String(f.get("name")).trim(), priceCents: Math.round(Number(f.get("price")) * 100), isDefault: f.get("isDefault") === "on" }, "Coffee added").then(() => form.reset());
      }}>
        <h3 className="h-card">Add a coffee</h3>
        <p className="small muted" style={{ margin: 0 }}>The default coffee’s price is used unless a coupon names a category. Price changes only affect future redemptions.</p>
        <div className="field"><label htmlFor="pr-n">Name / coupon category</label><input className="input" id="pr-n" name="name" required minLength={2} maxLength={60} placeholder="Standard coffee" /></div>
        <div className="field"><label htmlFor="pr-p">Price (LKR)</label><input className="input" id="pr-p" name="price" type="number" min="1" step="0.01" required placeholder="1000" /></div>
        <label className="small" style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="isDefault" /> Make this the default</label>
        <button className="btn btn-primary">Add coffee</button>
      </form>
      <div className="card panel">
        <h3 className="h-card">Coffee prices</h3>
        {!data ? <p className="muted">Loading…</p> : data.products.length === 0 ? <p className="muted" style={{ margin: 0 }}>Add a coffee price before students can redeem.</p> : data.products.map((p) => (
          <div key={p.id} className="list-row">
            <div><b>{p.name}</b> {p.isDefault && <span className="pill good">Default</span>} {!p.active && <span className="pill">Hidden</span>}<div className="meta">{formatLkr(p.priceCents)} · café discount 25% = {formatLkr(Math.round(p.priceCents / 4))}</div></div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
              <button className="btn btn-ghost btn-sm" onClick={() => {
                const v = window.prompt(`New price for ${p.name} (LKR)`, String(p.priceCents / 100));
                if (v && Number(v) > 0) save(`/coffee/products/${p.id}`, "PATCH", { priceCents: Math.round(Number(v) * 100) }, "Price updated");
              }}>Change price</button>
              {!p.isDefault && <button className="btn btn-ghost btn-sm" onClick={() => save(`/coffee/products/${p.id}`, "PATCH", { isDefault: true }, "Default changed")}>Make default</button>}
              <button className="btn btn-ghost btn-sm" onClick={() => save(`/coffee/products/${p.id}`, "PATCH", { active: !p.active }, p.active ? "Hidden" : "Shown")}>{p.active ? "Hide" : "Show"}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface Preview { student: { firstName: string; institution: string }; coffee: string; priceCents: number; discountBps: number; discountCents: number; payableCents: number; payer: "INSTITUTION" | "STUDENT"; studentPaysCents: number; confirmBy: string }
interface Done { ref: string; coffee: string; priceCents: number; studentPaysCents: number; payer: string; outlet: string; student?: { firstName: string; institution: string } }

/** The till: scan → check → confirm. */
export function TillPanel({ locations }: { locations: { id: string; name: string }[] }) {
  const [loc, setLoc] = useState(() => (typeof window !== "undefined" && localStorage.getItem("coffee:loc")) || locations[0]?.id || "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [pre, setPre] = useState<{ token: string; p: Preview } | null>(null);
  const [result, setResult] = useState<{ ok: true; d: Done } | { ok: false; message: string } | null>(null);
  const key = useRef<string>("");

  const scan = async (token: string) => {
    token = token.trim(); if (!token) return;
    if (!loc) return toast("Choose your outlet first");
    setBusy(true); setResult(null); setPre(null);
    try {
      const p = await api<Preview>("/coffee/till/scan", { method: "POST", json: { token, locationId: loc, position: await here() } });
      key.current = crypto.randomUUID(); setPre({ token, p }); setCode("");
    } catch (e) { setResult({ ok: false, message: (e as ApiFailure).message }); } finally { setBusy(false); }
  };
  const confirm = async () => {
    if (!pre) return;
    setBusy(true);
    try {
      const r = await api<{ redemption: Done }>("/coffee/till/redeem", { method: "POST", json: { token: pre.token, locationId: loc, position: await here() }, headers: { "idempotency-key": key.current } });
      setResult({ ok: true, d: { ...r.redemption, student: r.redemption.student ?? pre.p.student } }); setPre(null);
    } catch (e) { setResult({ ok: false, message: (e as ApiFailure).message }); setPre(null); } finally { setBusy(false); }
  };

  return (
    <div className="panel-grid">
      <div className="card panel">
        <h3 className="h-card">Scan a student’s coffee QR</h3>
        <div className="field"><label htmlFor="till-loc">Your outlet</label>
          <select className="select" id="till-loc" value={loc} onChange={(e) => { setLoc(e.target.value); localStorage.setItem("coffee:loc", e.target.value); }}>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select></div>
        <Scanner prefix="BC1." disabled={busy} onCode={scan} />
        <form onSubmit={(e) => { e.preventDefault(); scan(code); }} style={{ display: "flex", gap: 8 }}>
          <input className="input" placeholder="…or paste the code (starts with BC1.)" aria-label="Coffee QR code" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn btn-primary" disabled={busy || !code.trim()}>Check</button>
        </form>
        <p className="tiny muted" style={{ margin: 0 }}>Codes change every 60 seconds. Once checked, you have 2 minutes to confirm.</p>
      </div>
      <div className="card panel" aria-live="polite">
        {pre ? (
          <div className="till-result ok">
            <span className="eyebrow">Valid · ready to redeem</span>
            <h3 className="h-card" style={{ margin: 0, fontSize: 26 }}>{pre.p.student.firstName}</h3>
            <span className="muted">{pre.p.student.institution}</span>
            <div className="coffee-bill">
              <div><span>{pre.p.coffee}</span><b>{formatLkr(pre.p.priceCents)}</b></div>
              <div><span>Café discount ({pre.p.discountBps / 100}%)</span><b>− {formatLkr(pre.p.discountCents)}</b></div>
              <div><span>{pre.p.payer === "INSTITUTION" ? `Billed to ${pre.p.student.institution}` : "Student pays now"}</span><b>{formatLkr(pre.p.payableCents)}</b></div>
              <div className="total"><span>Collect from student</span><b>{pre.p.studentPaysCents ? formatLkr(pre.p.studentPaysCents) : "Nothing (free)"}</b></div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-primary" style={{ flex: 1 }} disabled={busy} onClick={confirm}>{busy ? "Redeeming…" : "Confirm & redeem"}</button>
              <button className="btn btn-ghost" disabled={busy} onClick={() => setPre(null)}>Cancel</button>
            </div>
          </div>
        ) : result?.ok ? (
          <div className="till-result ok">
            <span className="eyebrow">Redeemed ✓</span>
            <h3 className="h-card" style={{ margin: 0, fontSize: 26 }}>Serve {result.d.student?.firstName ?? "the student"} a {result.d.coffee}</h3>
            <span>{result.d.studentPaysCents ? `Collect ${formatLkr(result.d.studentPaysCents)} from the student.` : "Nothing to collect: it’s free for the student."}</span>
            <span className="tiny muted">Receipt {result.d.ref} · {result.d.outlet}</span>
            <button className="btn btn-ghost" onClick={() => setResult(null)}>Next customer</button>
          </div>
        ) : result ? (
          <div className="till-result bad">
            <span className="eyebrow">Not redeemed</span>
            <h3 className="h-card" style={{ margin: 0 }}>{result.message}</h3>
            <button className="btn btn-ghost" onClick={() => setResult(null)}>Try again</button>
          </div>
        ) : <p className="muted" style={{ margin: 0 }}>Scan a code to see the student and the coffee before redeeming.</p>}
      </div>
    </div>
  );
}
