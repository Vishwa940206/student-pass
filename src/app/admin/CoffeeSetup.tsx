"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, toast } from "@/lib/client";
import { NewAccountNotice } from "@/app/institution/StaffPanel";

interface Data {
  partnerId: string | null;
  merchants: { id: string; name: string; staff: { id: string; name: string; email: string; merchantRole: "ADMIN" | "STAFF" }[] }[];
  institutions: { id: string; name: string; shortName: string }[];
  sponsorIds: string[];
}

/**
 * Platform admin: create Barista's main account (business + admin login) and choose which universities
 * pay the 75%. Outlets, till staff and finance are run by Barista's own admins at /barista.
 */
export function CoffeeSetup() {
  const [d, setD] = useState<Data | null>(null);
  const [sponsors, setSponsors] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [login, setLogin] = useState<{ email: string; tempPassword: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api<Data>("/admin/coffee").then((r) => { setD(r); setSponsors(r.sponsorIds); }).catch(() => setD(null)), []);
  useEffect(() => { load(); }, [load]);
  if (!d) return null;
  const partner = d.merchants.find((x) => x.id === d.partnerId);
  const admins = partner?.staff.filter((s) => s.merchantRole === "ADMIN") ?? [];

  const createAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget; const f = new FormData(form);
    setBusy(true);
    try {
      const r = await api<{ email: string; tempPassword: string }>("/admin/coffee/partner", { method: "POST", json: { ...(partner ? {} : { name: f.get("name") || undefined }), adminName: f.get("adminName"), adminEmail: f.get("adminEmail") } });
      setLogin(r); form.reset(); await load();
    } catch (err) { toast((err as Error).message); }
    setBusy(false);
  };
  const save = async () => {
    try { await api("/admin/coffee", { method: "PUT", json: { sponsorIds: sponsors } }); toast("Universities saved"); load(); } catch (e) { toast((e as Error).message); }
  };
  const shown = d.institutions.filter((i) => !q || `${i.name} ${i.shortName}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div style={{ marginTop: 28 }}>
      <div className="sec-head"><div className="l"><span className="eyebrow">Partners</span><h2 className="h-sec">Barista coffee programme.</h2></div>
        <p className="r">One coffee a week per student (max 4 a month, 48 a year). Barista gives 25% off; universities ticked below pay the other 75%, other students pay it at the till.</p></div>
      <div className="panel-grid">
        <div className="card panel">
          <h3 className="h-card">{partner ? `${partner.name} main account` : "Create the Barista account"}</h3>
          {login ? <NewAccountNotice {...login} onDone={() => setLogin(null)} /> : (
            <>
              {partner ? (
                <>
                  <p className="small muted" style={{ margin: 0 }}>Barista’s admins sign in at <b>/barista</b>. From there they add outlets, till staff and more admins, upload coupons and see payments and settlements.</p>
                  {admins.map((s) => <div key={s.id} className="list-row"><div><b>{s.name}</b><div className="meta">{s.email} · Barista admin</div></div></div>)}
                  <p className="small" style={{ margin: "6px 0 0" }}><b>Add another Barista admin</b></p>
                </>
              ) : <p className="small muted" style={{ margin: 0 }}>One account for Barista, with its first admin login. No outlet needed here: Barista adds its own outlets after signing in.</p>}
              <form onSubmit={createAccount} className="cf-form">
                {!partner && <div className="field" style={{ gridColumn: "1 / -1" }}><label htmlFor="bp-n">Business name</label><input className="input" id="bp-n" name="name" defaultValue="Barista" required minLength={2} /></div>}
                <div className="field"><label htmlFor="bp-an">Admin’s name</label><input className="input" id="bp-an" name="adminName" required minLength={2} /></div>
                <div className="field"><label htmlFor="bp-ae">Admin’s email (username)</label><input className="input" id="bp-ae" name="adminEmail" type="email" required /></div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", gridColumn: "1 / -1" }}>
                  <button className="btn btn-primary" disabled={busy}>{partner ? "Add admin" : "Create Barista account"}</button>
                  {partner && <Link className="btn btn-ghost" href="/barista">Open the Barista portal</Link>}
                </div>
              </form>
            </>
          )}
        </div>
        <div className="card panel">
          <h3 className="h-card">Universities that pay the 75%</h3>
          <input className="input" aria-label="Search universities" placeholder="Search universities" value={q} onChange={(e) => setQ(e.target.value)} />
          <div style={{ maxHeight: 240, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
            {shown.map((i) => (
              <label key={i.id} className="small" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="checkbox" checked={sponsors.includes(i.id)} onChange={() => setSponsors((s) => s.includes(i.id) ? s.filter((x) => x !== i.id) : [...s, i.id])} />{i.name}
              </label>
            ))}
          </div>
          <div><button className="btn btn-primary" onClick={save} disabled={!partner}>Save</button>{!partner && <span className="tiny muted" style={{ marginLeft: 8 }}>Create the Barista account first.</span>}</div>
        </div>
      </div>
    </div>
  );
}
