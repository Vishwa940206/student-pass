"use client";
import { useRef, useState } from "react";
import { api, toast } from "@/lib/client";

const HEADERS = ["Outlet name", "Code", "District", "Company name", "Bank", "Branch", "Account name", "Account number", "Latitude", "Longitude", "Range (m)"];
const KEYS = ["name", "code", "district", "companyName", "bankName", "bankBranch", "accountName", "accountNumber", "lat", "lng", "radiusM"] as const;
const ALIASES: Record<string, (typeof KEYS)[number]> = {
  "outlet name": "name", outlet: "name", name: "name", code: "code", "outlet code": "code", district: "district",
  "company name": "companyName", company: "companyName", bank: "bankName", "bank name": "bankName", branch: "bankBranch", "bank branch": "bankBranch",
  "account name": "accountName", "account number": "accountNumber", "account no": "accountNumber", "account no.": "accountNumber",
  latitude: "lat", lat: "lat", longitude: "lng", lng: "lng", long: "lng", "range (m)": "radiusM", range: "radiusM", radius: "radiusM",
};
const SAMPLE = [HEADERS, ["Kollupitiya", "KOL", "Colombo", "Barista Lanka (Pvt) Ltd", "Commercial Bank", "Kollupitiya", "Barista Lanka (Pvt) Ltd", "1000234567", "6.9114", "79.8497", "150"]];

/** Minimal CSV parser: commas, quoted fields with "" escapes, CRLF/LF. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let f = ""; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; continue; }
    if (c === '"') q = true;
    else if (c === "," || c === "\t") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f.length || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

type Row = Record<(typeof KEYS)[number], string>;
interface Result { total: number; valid: number; imported: number; issues: { row: number; message: string }[]; preview: { name: string; code: string; district: string; companyName: string | null; bank: string | null; account: string | null; located: boolean }[] }

/** Barista admins: add many outlets from a CSV (Excel → Save as CSV). Checked first; all-or-nothing. */
export function BulkOutlets({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const template = () => {
    const blob = new Blob(["\ufeff" + SAMPLE.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n"], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "barista-outlets-template.csv"; a.click(); URL.revokeObjectURL(a.href);
  };
  const reset = () => { setRows(null); setRes(null); setFileName(""); if (input.current) input.current.value = ""; };
  const check = async (r: Row[], dryRun: boolean) => {
    setBusy(true);
    try {
      const out = await api<Result>("/coffee/team/outlets/bulk", { method: "POST", json: { rows: r, dryRun } });
      setRes(out);
      if (!dryRun && out.imported) { toast(`${out.imported} outlets added`); reset(); setOpen(false); onDone(); }
    } catch (e) { toast((e as Error).message); }
    setBusy(false);
  };
  const pick = async (f: File) => {
    if (f.size > 1024 * 1024) { toast("The file is larger than 1 MB"); return; }
    const grid = parseCsv((await f.text()).replace(/^\ufeff/, ""));
    if (grid.length < 2) { toast("The file has no outlet rows under the header row"); return; }
    const map = grid[0].map((h) => ALIASES[h.trim().toLowerCase()]);
    for (const need of ["name", "code", "district"] as const) if (!map.includes(need)) { toast(`Missing column: ${HEADERS[KEYS.indexOf(need)]}. Use the template.`); return; }
    if (grid.length - 1 > 500) { toast("Up to 500 outlets per file"); return; }
    const parsed = grid.slice(1).map((r) => {
      const o = Object.fromEntries(KEYS.map((k) => [k, ""])) as Row;
      r.forEach((v, i) => { const k = map[i]; if (k) o[k] = v.trim(); });
      return o;
    });
    setFileName(f.name); setRows(parsed); check(parsed, true);
  };

  if (!open) return <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)} style={{ justifySelf: "start" }}>＋ Add many outlets (CSV)</button>;
  return (
    <div className="bo">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <b>Add many outlets at once</b>
        <span style={{ display: "flex", gap: 6 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={template}>Download template</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { reset(); setOpen(false); }}>Close</button>
        </span>
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>Fill in the template in Excel, then <b>File → Save as → CSV</b>. Required: outlet name, code and district. Company, bank, account and location are optional. Nothing is added until you confirm, and if any row has a problem, no outlets are added.</p>
      <label htmlFor="bo-file" className={`cp-drop${rows ? " has-file" : ""}`}>
        <span className="cp-drop-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M8 13h8 M8 17h8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
        <span className="cp-drop-txt">{rows ? <><b>{fileName}</b><small>{rows.length} outlet row{rows.length === 1 ? "" : "s"} · choose another file to replace it</small></> : <><b>Choose a CSV file</b><small>Saved from the template · up to 500 outlets</small></>}</span>
        <span className="cp-drop-btn">{rows ? "Change" : "Browse"}</span>
        <input ref={input} className="sr" id="bo-file" type="file" accept=".csv,text/csv" onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); }} />
      </label>
      {busy && !res && <p className="muted small" style={{ margin: 0 }}>Checking the file…</p>}
      {res && (
        <>
          <div className="kpis" style={{ marginBottom: 0 }}>
            <div className="stat"><span className="tiny">Rows</span><b>{res.total}</b></div>
            <div className="stat" style={{ background: res.issues.length ? undefined : "color-mix(in oklab, var(--mint) 25%, var(--surface))" }}><span className="tiny">Ready to add</span><b>{res.issues.length ? 0 : res.valid}</b></div>
            <div className="stat"><span className="tiny">Problems</span><b>{res.issues.length}</b></div>
          </div>
          {res.issues.length > 0 && (
            <div className="bo-issues" role="alert">
              <b>Fix these rows, save the file again and re-upload it:</b>
              {res.issues.map((i, k) => <div key={k}>Row {i.row}: {i.message}</div>)}
            </div>
          )}
          {!res.issues.length && (
            <div className="cf-table-wrap"><table className="gradebook">
              <thead><tr><th>Outlet</th><th>Code</th><th>District</th><th>Company</th><th>Bank</th><th>Account</th><th>Location</th></tr></thead>
              <tbody>{res.preview.map((p) => <tr key={p.code}><td>{p.name}</td><td><code>{p.code}</code></td><td>{p.district}</td><td>{p.companyName ?? "—"}</td><td>{p.bank ?? "—"}</td><td>{p.account ?? "—"}</td><td>{p.located ? "📍 Set" : "—"}</td></tr>)}</tbody>
            </table></div>
          )}
          {!res.issues.length && res.total > res.preview.length && <p className="tiny muted" style={{ margin: 0 }}>Showing the first {res.preview.length} of {res.total}.</p>}
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-primary btn-sm" disabled={busy || !!res.issues.length || !rows} onClick={() => rows && window.confirm(`Add ${res.total} outlets?`) && check(rows, false)}>{busy ? "Adding…" : `Add ${res.total} outlets`}</button>
            <button className="btn btn-ghost btn-sm" onClick={reset}>Start again</button>
          </div>
        </>
      )}
    </div>
  );
}
