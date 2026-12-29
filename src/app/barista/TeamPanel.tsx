"use client";
import { useCallback, useEffect, useState } from "react";
import { api, toast } from "@/lib/client";
import { DISTRICTS } from "@/lib/os/labels";
import { NewAccountNotice } from "@/app/institution/StaffPanel";
import { BulkOutlets } from "./BulkOutlets";

interface Outlet {
  id: string; name: string; code: string; district: string; inProgramme: boolean; redemptions: number; lat: number | null; lng: number | null; radiusM: number;
  companyName: string | null; bankName: string | null; bankBranch: string | null; accountName: string | null; accountNumber: string | null; accountLast4: string | null;
}
interface Team {
  name: string;
  me: string;
  outlets: Outlet[];
  staff: { id: string; name: string; email: string; role: "ADMIN" | "STAFF" }[];
}

/** Barista admins: outlets and logins. */
export function TeamPanel() {
  const [t, setT] = useState<Team | null>(null);
  const [login, setLogin] = useState<{ email: string; tempPassword: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const load = useCallback(() => api<Team>("/coffee/team").then(setT).catch((e) => toast((e as Error).message)), []);
  useEffect(() => { load(); }, [load]);
  if (!t) return <p className="muted">Loading…</p>;

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await fn(); toast(done); await load(); } catch (e) { toast((e as Error).message); }
    setBusy(false);
  };
  const addOutlet = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget; const f = new FormData(form);
    run(() => api("/coffee/team/outlets", { method: "POST", json: { name: f.get("name"), code: f.get("code"), district: f.get("district") } }).then(() => form.reset()), "Outlet added");
  };
  const saveCompany = (o: Outlet, e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) ?? "").trim();
    const acct = str("accountNumber");
    run(() => api(`/coffee/team/outlets/${o.id}/company`, { method: "PUT", json: {
      companyName: str("companyName"), bankName: str("bankName"), bankBranch: str("bankBranch"), accountName: str("accountName"),
      ...(acct !== (o.accountNumber ?? "") && { accountNumber: acct }),
    } }).then(() => setEditing(null)), `${o.name} company & bank details saved`);
  };
  const patch = (id: string, json: unknown, done: string) => run(() => api(`/coffee/team/outlets/${id}`, { method: "PATCH", json }), done);
  const setFromHere = (o: Team["outlets"][number]) => {
    if (!navigator.geolocation) { toast("This browser can’t share its location"); return; }
    toast("Getting your location…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const acc = Math.round(p.coords.accuracy);
        if (!window.confirm(`Save this spot as ${o.name}'s location?\n\n${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)} (accurate to about ${acc} m).\n\nDo this while standing inside the outlet.`)) return;
        patch(o.id, { lat: p.coords.latitude, lng: p.coords.longitude }, `${o.name} location saved`);
      },
      (e) => toast(e.code === 1 ? "Location permission was refused" : "Couldn’t get your location. Try again near a window."),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  };
  const typeIn = (o: Team["outlets"][number]) => {
    const v = window.prompt(`Coordinates for ${o.name}, as "latitude, longitude".\nTip: in Google Maps, long-press the shop and copy the numbers shown.`, o.lat != null ? `${o.lat}, ${o.lng}` : "");
    if (v == null) return;
    const m = v.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!m) { toast("Use the format 6.9147, 79.8527"); return; }
    patch(o.id, { lat: Number(m[1]), lng: Number(m[2]) }, `${o.name} location saved`);
  };
  const radius = (o: Team["outlets"][number]) => {
    const v = window.prompt(`How far from the saved spot can a till phone be at ${o.name}? (metres, 30–2000)\nIndoor GPS can be 20–100 m out, so 150 m suits most shops; use more in large malls.`, String(o.radiusM));
    if (v == null) return;
    const n = Math.round(Number(v));
    if (!(n >= 30 && n <= 2000)) { toast("Use a number from 30 to 2000"); return; }
    patch(o.id, { radiusM: n }, `${o.name} range set to ${n} m`);
  };

  const addStaff = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget; const f = new FormData(form);
    setBusy(true);
    try {
      const r = await api<{ email: string; tempPassword: string }>("/coffee/team/staff", { method: "POST", json: { name: f.get("name"), email: f.get("email"), role: f.get("role") } });
      setLogin(r); form.reset(); await load();
    } catch (err) { toast((err as Error).message); }
    setBusy(false);
  };

  return (
    <div className="panel-grid">
      <div className="card panel">
        <h3 className="h-card">Outlets <span className="muted small">· {t.outlets.filter((o) => o.inProgramme).length} redeeming</span></h3>
        {t.outlets.length === 0 && <p className="muted" style={{ margin: 0 }}>No outlets yet. Add your first one below. Till staff choose their outlet when they redeem.</p>}
        {t.outlets.map((o) => (
          <div key={o.id} className="list-row">
            <div>
              <b>{o.name}</b> <span className="pill">{o.code}</span>
              <div className="meta">{o.district} · {o.redemptions} redemption{o.redemptions === 1 ? "" : "s"} · {o.inProgramme ? "Redeeming coffees" : "Paused"}</div>
              <div className="meta">
                {o.lat != null
                  ? <>📍 Location set · till phones must be within <b>{o.radiusM} m</b> · <a href={`https://www.google.com/maps?q=${o.lat},${o.lng}`} target="_blank" rel="noreferrer">View on map</a></>
                  : <span style={{ color: "var(--sun-ink, #9a5b00)" }}>⚠ No location yet: any phone can redeem for this outlet</span>}
              </div>
              {editing === o.id ? (
                <form className="ob-form" onSubmit={(e) => saveCompany(o, e)}>
                  <div className="field ob-wide"><label htmlFor={`oc-${o.id}`}>Company name</label><input className="input" id={`oc-${o.id}`} name="companyName" defaultValue={o.companyName ?? ""} placeholder="e.g. Barista Lanka (Pvt) Ltd" maxLength={120} /></div>
                  <div className="field"><label htmlFor={`ob-${o.id}`}>Bank</label><input className="input" id={`ob-${o.id}`} name="bankName" defaultValue={o.bankName ?? ""} placeholder="e.g. Commercial Bank" maxLength={80} /></div>
                  <div className="field"><label htmlFor={`obr-${o.id}`}>Branch</label><input className="input" id={`obr-${o.id}`} name="bankBranch" defaultValue={o.bankBranch ?? ""} placeholder="e.g. Kollupitiya" maxLength={80} /></div>
                  <div className="field"><label htmlFor={`oan-${o.id}`}>Account name</label><input className="input" id={`oan-${o.id}`} name="accountName" defaultValue={o.accountName ?? ""} placeholder="Name on the account" maxLength={120} /></div>
                  <div className="field"><label htmlFor={`oac-${o.id}`}>Account number</label><input className="input" id={`oac-${o.id}`} name="accountNumber" defaultValue={o.accountNumber ?? ""} inputMode="numeric" autoComplete="off" placeholder="Digits only" pattern="[0-9][0-9 \-]{3,28}[0-9]" /></div>
                  <div className="ob-wide" style={{ display: "flex", gap: 8 }}>
                    <button className="btn btn-primary btn-sm" disabled={busy}>Save details</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                  </div>
                </form>
              ) : (o.companyName || o.bankName || o.accountLast4) ? (
                <div className="ob-card">
                  <div className="ob-row"><span>Company</span><b>{o.companyName ?? "—"}</b></div>
                  <div className="ob-row"><span>Bank</span><b>{[o.bankName, o.bankBranch].filter(Boolean).join(" · ") || "—"}</b></div>
                  <div className="ob-row"><span>Account name</span><b>{o.accountName ?? "—"}</b></div>
                  <div className="ob-row"><span>Account no.</span><b><AccountNo full={o.accountNumber} last4={o.accountLast4} /></b></div>
                </div>
              ) : <div className="meta" style={{ marginTop: 4 }}>No company or bank details yet.</div>}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                {editing !== o.id && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setEditing(o.id)}>{o.companyName || o.accountLast4 ? "Edit company & bank" : "Add company & bank"}</button>}
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setFromHere(o)}>Use my current location</button>
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => typeIn(o)}>Enter coordinates</button>
                {o.lat != null && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => radius(o)}>Range ({o.radiusM} m)</button>}
                {o.lat != null && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => window.confirm(`Remove ${o.name}'s location? Phones anywhere could then redeem for it.`) && patch(o.id, { lat: null, lng: null }, "Location removed")}>Remove location</button>}
              </div>
            </div>
            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => patch(o.id, { inProgramme: !o.inProgramme }, o.inProgramme ? "Outlet paused" : "Outlet reopened")}>{o.inProgramme ? "Pause" : "Reopen"}</button>
          </div>
        ))}
        <form onSubmit={addOutlet} className="cf-form" style={{ marginTop: 6 }}>
          <div className="field"><label htmlFor="o-n">Outlet name</label><input className="input" id="o-n" name="name" placeholder="Kollupitiya" required minLength={2} /></div>
          <div className="field"><label htmlFor="o-c">Code</label><input className="input" id="o-c" name="code" placeholder="KOL" required pattern="[A-Za-z0-9]{2,6}" /></div>
          <div className="field"><label htmlFor="o-d">District</label><select className="select" id="o-d" name="district" defaultValue="Colombo">{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</select></div>
          <button className="btn btn-primary" disabled={busy} style={{ justifySelf: "start" }}>Add outlet</button>
        </form>
        <BulkOutlets onDone={load} />
      </div>

      <div className="card panel">
        <h3 className="h-card">Team logins</h3>
        {login ? <NewAccountNotice {...login} onDone={() => setLogin(null)} /> : (
          <form onSubmit={addStaff} className="cf-form">
            <div className="field"><label htmlFor="s-n">Name</label><input className="input" id="s-n" name="name" required minLength={2} /></div>
            <div className="field"><label htmlFor="s-e">Email (their username)</label><input className="input" id="s-e" name="email" type="email" required /></div>
            <div className="field"><label htmlFor="s-r">Access</label>
              <select className="select" id="s-r" name="role" defaultValue="STAFF">
                <option value="STAFF">Till staff (redeem only)</option>
                <option value="ADMIN">Admin (incl. finance)</option>
              </select></div>
            <button className="btn btn-primary" disabled={busy}>Create login</button>
          </form>
        )}
        {t.staff.map((s) => (
          <div key={s.id} className="list-row">
            <div><b>{s.name}</b>{s.id === t.me && <span className="muted small"> (you)</span>}<div className="meta">{s.email} · {s.role === "ADMIN" ? "Admin" : "Till staff"}</div></div>
            {s.id !== t.me && (
              <div style={{ display: "flex", gap: 6 }}>
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => api(`/coffee/team/staff/${s.id}`, { method: "PATCH", json: { role: s.role === "ADMIN" ? "STAFF" : "ADMIN" } }), "Access updated")}>{s.role === "ADMIN" ? "Make till staff" : "Make admin"}</button>
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => confirm(`Remove ${s.name}’s login? They are signed out straight away.`) && run(() => api(`/coffee/team/staff/${s.id}`, { method: "DELETE" }), "Login removed")}>Remove</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Shows ••••1234; tap to reveal the full number (it's only sent to Barista and platform admins). */
function AccountNo({ full, last4 }: { full: string | null; last4: string | null }) {
  const [show, setShow] = useState(false);
  if (!last4) return <>—</>;
  return (
    <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
      <code>{show && full ? full : `•••• ${last4}`}</code>
      {full && <button type="button" className="ob-reveal" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button>}
    </span>
  );
}
