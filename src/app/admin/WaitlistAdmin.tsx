"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { fmtDateTime } from "@/lib/format";

/** Platform admin: launch waitlist from the coming-soon page. */
export function WaitlistAdmin() {
  const [d, setD] = useState<{ count: number; recent: { id: string; email: string; institution: string | null; createdAt: string }[] } | null>(null);
  useEffect(() => { api<{ count: number; recent: { id: string; email: string; institution: string | null; createdAt: string }[] }>("/admin/waitlist").then(setD).catch(() => setD(null)); }, []);
  if (!d) return null;
  return (
    <div className="card panel" style={{ marginBottom: 20 }}>
      <div className="row" style={{ alignItems: "center" }}>
        <div><span className="eyebrow">Launch waitlist</span><h3 className="h-card" style={{ margin: 0 }}>{d.count.toLocaleString()} {d.count === 1 ? "person" : "people"} waiting</h3></div>
        <a className="btn btn-ghost btn-sm" href="/api/v1/admin/waitlist?format=csv">Download CSV</a>
      </div>
      {d.recent.slice(0, 5).map((r) => (
        <div key={r.id} className="list-row"><span>{r.email}{r.institution ? <span className="tiny"> · {r.institution}</span> : null}</span><span className="tiny">{fmtDateTime(r.createdAt)}</span></div>
      ))}
    </div>
  );
}
