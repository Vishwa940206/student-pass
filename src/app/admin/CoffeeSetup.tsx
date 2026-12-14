"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, toast } from "@/lib/client";

interface Data {
  partnerId: string | null;
  merchants: { id: string; name: string; staff: { id: string; name: string; email: string; merchantRole: "ADMIN" | "STAFF" }[] }[];
  institutions: { id: string; name: string; shortName: string }[];
  sponsorIds: string[];
}

/** Platform admin: which café runs the coffee programme and which universities pay for their students. */
export function CoffeeSetup() {
  const [d, setD] = useState<Data | null>(null);
  const [partner, setPartner] = useState("");
  const [sponsors, setSponsors] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const load = useCallback(() => api<Data>("/admin/coffee").then((r) => { setD(r); setPartner(r.partnerId ?? ""); setSponsors(r.sponsorIds); }).catch(() => setD(null)), []);
  useEffect(() => { load(); }, [load]);
  if (!d) return null;
  const m = d.merchants.find((x) => x.id === partner);
  const save = async () => {
    if (!partner) return toast("Choose the café");
    try { await api("/admin/coffee", { method: "PUT", json: { partnerId: partner, sponsorIds: sponsors } }); toast("Coffee programme saved"); load(); } catch (e) { toast((e as Error).message); }
  };
  const role = async (userId: string, merchantRole: "ADMIN" | "STAFF") => {
    try { await api(`/admin/merchants/${partner}/staff/${userId}`, { method: "PATCH", json: { merchantRole } }); toast("Role updated"); load(); } catch (e) { toast((e as Error).message); }
  };
  const shown = d.institutions.filter((i) => !q || `${i.name} ${i.shortName}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div style={{ marginTop: 28 }}>
      <div className="sec-head"><div className="l"><span className="eyebrow">Partners</span><h2 className="h-sec">Coffee programme.</h2></div>
        <p className="r">One coffee a week per student (max 4 a month, 48 a year). The café gives 25% off; universities ticked below pay the other 75%, everyone else’s students pay it at the till.</p></div>
      <div className="panel-grid">
        <div className="card panel">
          <h3 className="h-card">Café and universities</h3>
          <div className="field"><label htmlFor="cs-m">Café running the programme</label>
            <select className="select" id="cs-m" value={partner} onChange={(e) => setPartner(e.target.value)}>
              <option value="">Choose a merchant…</option>
              {d.merchants.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <span className="tiny muted">Add the café first under Merchants and offers (with its outlets and a staff login).</span></div>
          <div className="field"><label htmlFor="cs-q">Universities that pay the 75% for their students</label>
            <input className="input" id="cs-q" placeholder="Search universities" value={q} onChange={(e) => setQ(e.target.value)} />
            <div style={{ maxHeight: 220, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4, marginTop: 6 }}>
              {shown.map((i) => (
                <label key={i.id} className="small" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input type="checkbox" checked={sponsors.includes(i.id)} onChange={() => setSponsors((s) => s.includes(i.id) ? s.filter((x) => x !== i.id) : [...s, i.id])} />{i.name}
                </label>
              ))}
            </div></div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn btn-primary" onClick={save}>Save</button>
            {d.partnerId && <Link className="btn btn-ghost" href="/barista">Open the coffee dashboard</Link>}
          </div>
        </div>
        <div className="card panel">
          <h3 className="h-card">{m ? `${m.name} logins` : "Café logins"}</h3>
          {!m ? <p className="muted" style={{ margin: 0 }}>Choose the café to manage its logins.</p> : m.staff.length === 0 ? <p className="muted" style={{ margin: 0 }}>No logins yet. Add one under Merchants and offers.</p> : m.staff.map((s) => (
            <div key={s.id} className="list-row">
              <div><b>{s.name}</b><div className="meta">{s.email} · {s.merchantRole === "ADMIN" ? "Café admin: coupons, prices, reports, settlement" : "Till staff: scan and redeem"}</div></div>
              <button className="btn btn-ghost btn-sm" onClick={() => role(s.id, s.merchantRole === "ADMIN" ? "STAFF" : "ADMIN")}>{s.merchantRole === "ADMIN" ? "Make till staff" : "Make café admin"}</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
