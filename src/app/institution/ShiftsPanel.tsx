"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, toast } from "@/lib/client";
import { fmtDateTime } from "@/lib/format";
import type { StaffRole } from "./InstitutionView";

interface Shift { startTime: string; endTime: string; days: number[]; note: string | null; hours: number; updatedAt: string }
interface Row { id: string; name: string; email: string; staffRole: StaffRole; shift: Shift | null }
interface Change { id: string; staffName: string; changedByName: string; summary: string; createdAt: string }

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const PRESETS: [string, number[]][] = [["Mon–Fri", [1, 2, 3, 4, 5]], ["Mon–Sat", [1, 2, 3, 4, 5, 6]], ["Every day", [1, 2, 3, 4, 5, 6, 7]]];
const ROLE: Record<StaffRole, string> = { ADMIN: "Admin", LECTURER: "Lecturer", COUNSELLOR: "Counsellor", HR: "HR" };

function daysText(d: number[]) {
  if (d.length === 7) return "Every day";
  const s = [...d].sort((a, b) => a - b);
  const run = s.every((x, i) => i === 0 || x === s[i - 1] + 1);
  return run && s.length > 2 ? `${DAYS[s[0] - 1]}–${DAYS[s[s.length - 1] - 1]}` : s.map((x) => DAYS[x - 1]).join(", ");
}
function hours(a: string, b: string) {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  let d = m(b) - m(a); if (d <= 0) d += 1440;
  return Math.round((d / 60) * 100) / 100;
}

/**
 * Staff shifts editor. Used by institution admins and HR (endpoint "/institution/shifts")
 * and by platform admins (endpoint "/admin/shifts" with an institutionId).
 */
export function ShiftsPanel({ endpoint, institutionId, meId }: { endpoint: string; institutionId?: string; meId?: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [history, setHistory] = useState<Change[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("18:00");
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const qs = institutionId ? `?institutionId=${encodeURIComponent(institutionId)}` : "";

  const load = useCallback(() => {
    api<{ staff: Row[]; history: Change[] }>(`${endpoint}${qs}`)
      .then((r) => { setRows(r.staff); setHistory(r.history); })
      .catch((e) => { setRows([]); toast((e as Error).message); });
  }, [endpoint, qs]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => !t || r.name.toLowerCase().includes(t) || r.email.toLowerCase().includes(t) || ROLE[r.staffRole].toLowerCase().includes(t));
  }, [rows, q]);

  if (rows === null) return <p className="muted">Loading shifts…</p>;

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const edit = (r: Row) => {
    setSelected(new Set([r.id]));
    if (r.shift) { setStart(r.shift.startTime); setEnd(r.shift.endTime); setDays(r.shift.days); setNote(r.shift.note ?? ""); }
    document.getElementById("shift-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const clear = async (r: Row) => {
    if (!window.confirm(`Clear ${r.name}’s shift?`)) return;
    try { await api(`${endpoint}/${r.id}`, { method: "DELETE" }); toast("Shift cleared"); load(); } catch (e) { toast((e as Error).message); }
  };
  const apply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected.size) return toast("Tick at least one person in the list");
    if (!days.length) return toast("Choose at least one working day");
    setBusy(true);
    try {
      const r = await api<{ updated: number }>(endpoint, {
        method: "PUT",
        json: { ...(institutionId && { institutionId }), userIds: [...selected], startTime: start, endTime: end, days, note: note.trim() || undefined },
      });
      toast(`Shift saved for ${r.updated} ${r.updated === 1 ? "person" : "people"}`);
      setSelected(new Set()); load();
    } catch (err) { toast((err as Error).message); } finally { setBusy(false); }
  };
  const allShown = shown.length > 0 && shown.every((r) => selected.has(r.id));
  const withShift = rows.filter((r) => r.shift).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="panel-grid">
        <form id="shift-form" className="card panel" onSubmit={apply}>
          <h3 className="h-card">Set a shift</h3>
          <p className="small muted" style={{ margin: 0 }}>Tick people in the list, choose their hours and days, then save. Times are Sri Lanka time; an end time earlier than the start means the shift ends the next day.</p>
          <div className="form-grid">
            <div className="field"><label htmlFor="sh-start">Start</label><input className="input" id="sh-start" type="time" required value={start} onChange={(e) => setStart(e.target.value)} /></div>
            <div className="field"><label htmlFor="sh-end">End</label><input className="input" id="sh-end" type="time" required value={end} onChange={(e) => setEnd(e.target.value)} /></div>
          </div>
          <div className="field">
            <label>Working days</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {DAYS.map((d, i) => (
                <button type="button" key={d} className="chip" aria-pressed={days.includes(i + 1)}
                  onClick={() => setDays((x) => x.includes(i + 1) ? x.filter((y) => y !== i + 1) : [...x, i + 1].sort())}>{d}</button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
              {PRESETS.map(([l, d]) => <button type="button" key={l} className="btn btn-ghost btn-sm" onClick={() => setDays(d)}>{l}</button>)}
            </div>
          </div>
          <div className="field"><label htmlFor="sh-note">Note (optional)</label><input className="input" id="sh-note" maxLength={200} placeholder="e.g. Lunch 1–2pm, Saturday half day" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <p className="small" style={{ margin: 0 }}>
            <b>{start}–{end}</b>{end < start ? " (next day)" : ""} · {days.length ? daysText(days) : "no days"} · {start === end ? "—" : `${hours(start, end)} h a day`}
          </p>
          <button className="btn btn-primary" disabled={busy || !selected.size}>
            {busy ? "Saving…" : selected.size ? `Save for ${selected.size} ${selected.size === 1 ? "person" : "people"}` : "Tick people to save"}
          </button>
        </form>

        <div className="card panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h3 className="h-card" style={{ margin: 0 }}>{rows.length} staff · {withShift} with a shift</h3>
            <input className="input" style={{ maxWidth: 200 }} placeholder="Search" aria-label="Search staff" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {rows.length === 0 ? <p className="muted">No staff accounts yet.</p> : (
            <>
              <label className="small" style={{ display: "flex", gap: 8, alignItems: "center", paddingTop: 8 }}>
                <input type="checkbox" checked={allShown} onChange={() => setSelected((s) => { const n = new Set(s); shown.forEach((r) => allShown ? n.delete(r.id) : n.add(r.id)); return n; })} />
                Select {q ? "these" : "everyone"}
              </label>
              {shown.map((r) => (
                <div key={r.id} className="list-row">
                  <label style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer", flex: 1 }}>
                    <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} style={{ marginTop: 4 }} aria-label={`Select ${r.name}`} />
                    <div>
                      <b>{r.name}</b>{r.id === meId && <span className="tiny"> (you)</span>}
                      <div className="meta">{ROLE[r.staffRole]} · {r.shift
                        ? <>{r.shift.startTime}–{r.shift.endTime}{r.shift.endTime < r.shift.startTime ? " (next day)" : ""} · {daysText(r.shift.days)} · {r.shift.hours} h{r.shift.note ? ` · ${r.shift.note}` : ""}</>
                        : <i>No shift set</i>}</div>
                    </div>
                  </label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => edit(r)}>Edit</button>
                    {r.shift && <button className="btn btn-ghost btn-sm" onClick={() => clear(r)}>Clear</button>}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      <div className="card panel">
        <h3 className="h-card">Recent changes</h3>
        {history.length === 0 ? <p className="muted" style={{ margin: 0 }}>No changes yet.</p> : history.map((h) => (
          <div key={h.id} className="list-row">
            <div><b>{h.staffName}</b><div className="meta">{h.summary}</div></div>
            <div className="meta" style={{ textAlign: "right" }}>{h.changedByName}<br />{fmtDateTime(h.createdAt)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
