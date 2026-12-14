"use client";
import { useCallback, useEffect, useState } from "react";
import { api, toast } from "@/lib/client";
import { DISTRICTS } from "@/lib/os/labels";
import { NewAccountNotice } from "@/app/institution/StaffPanel";

interface Team {
  name: string;
  me: string;
  outlets: { id: string; name: string; code: string; district: string; inProgramme: boolean; redemptions: number }[];
  staff: { id: string; name: string; email: string; role: "ADMIN" | "STAFF" }[];
}

/** Barista admins: outlets and logins. */
export function TeamPanel() {
  const [t, setT] = useState<Team | null>(null);
  const [login, setLogin] = useState<{ email: string; tempPassword: string } | null>(null);
  const [busy, setBusy] = useState(false);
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
            <div><b>{o.name}</b> <span className="pill">{o.code}</span><div className="meta">{o.district} · {o.redemptions} redemption{o.redemptions === 1 ? "" : "s"} · {o.inProgramme ? "Redeeming coffees" : "Paused"}</div></div>
            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => api(`/coffee/team/outlets/${o.id}`, { method: "PATCH", json: { inProgramme: !o.inProgramme } }), o.inProgramme ? "Outlet paused" : "Outlet reopened")}>{o.inProgramme ? "Pause" : "Reopen"}</button>
          </div>
        ))}
        <form onSubmit={addOutlet} className="cf-form" style={{ marginTop: 6 }}>
          <div className="field"><label htmlFor="o-n">Outlet name</label><input className="input" id="o-n" name="name" placeholder="Kollupitiya" required minLength={2} /></div>
          <div className="field"><label htmlFor="o-c">Code</label><input className="input" id="o-c" name="code" placeholder="KOL" required pattern="[A-Za-z0-9]{2,6}" /></div>
          <div className="field"><label htmlFor="o-d">District</label><select className="select" id="o-d" name="district" defaultValue="Colombo">{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</select></div>
          <button className="btn btn-primary" disabled={busy} style={{ justifySelf: "start" }}>Add outlet</button>
        </form>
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
