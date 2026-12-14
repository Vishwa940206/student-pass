"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { ShiftsPanel } from "@/app/institution/ShiftsPanel";

interface Inst { id: string; name: string; shortName: string; slug?: string }

/** Platform admin: edit staff shifts for any institution. */
export function ShiftsAdmin() {
  const [ok, setOk] = useState(false);
  const [insts, setInsts] = useState<Inst[]>([]);
  const [inst, setInst] = useState("");

  useEffect(() => {
    // Only platform admins can read the staff list; use it to decide whether to show this section.
    api<{ staff: { institution: Inst }[] }>("/admin/institution-staff").then((r) => {
      setOk(true);
      const seen = new Map<string, Inst>();
      r.staff.forEach((s) => seen.set(s.institution.id, s.institution));
      const list = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
      setInsts(list);
      if (list.length) setInst((cur) => cur || list[0].id);
    }).catch(() => setOk(false));
  }, []);

  if (!ok) return null;
  return (
    <div style={{ marginTop: 28 }}>
      <div className="sec-head"><div className="l"><span className="eyebrow">People</span><h2 className="h-sec">Staff shifts.</h2></div>
        <p className="r">Working hours and days for each institution’s staff. Institution admins and HR can edit their own institution’s shifts too.</p></div>
      {insts.length === 0 ? <p className="muted">No institution has staff accounts yet.</p> : (
        <>
          <div className="field" style={{ maxWidth: 360, marginBottom: 14 }}>
            <label htmlFor="sa-inst">Institution</label>
            <select className="select" id="sa-inst" value={inst} onChange={(e) => setInst(e.target.value)}>
              {insts.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </div>
          {inst && <ShiftsPanel key={inst} endpoint="/admin/shifts" institutionId={inst} />}
        </>
      )}
    </div>
  );
}
