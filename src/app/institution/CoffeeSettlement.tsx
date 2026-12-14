"use client";
import { useEffect, useState } from "react";
import { api, ApiFailure } from "@/lib/client";
import { ActivityPanel, OverviewPanel, RedemptionsPanel, SettlementPanel, type Meta } from "@/app/barista/Finance";
import { useFilters } from "@/app/barista/useFilters";

/** Institution OS: what the university owes the coffee partner, day by day. Admins only. */
export function CoffeeSettlement() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<"settlement" | "overview" | "redemptions" | "activity">("settlement");
  const f = useFilters("30d");
  useEffect(() => { api<Meta>("/coffee/meta").then(setMeta).catch((e: ApiFailure) => setErr(e.message)); }, []);
  if (err) return <div className="card panel"><h3 className="h-card">Barista settlement</h3><p className="muted" style={{ margin: 0 }}>{err}</p></div>;
  if (!meta) return <p className="muted">Loading…</p>;
  const sponsored = meta.institutions[0]?.sponsored;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <p className="muted" style={{ margin: 0 }}>
        {sponsored
          ? <>Your students get one free coffee a week at {meta.partner}. {meta.partner} gives 25% off; you pay the other 75%. Review each day, record payments, then finalise.</>
          : <>Your students get 25% off one coffee a week at {meta.partner} and pay the rest themselves, so there’s nothing for you to settle.</>}
      </p>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {([["settlement", "Daily settlement"], ["overview", "Overview"], ["redemptions", "Student redemptions"], ["activity", "Activity"]] as const).map(([k, l]) => (
          <button key={k} className="chip" aria-pressed={view === k} onClick={() => setView(k)}>{l}</button>
        ))}
      </div>
      {view === "settlement" && <SettlementPanel f={f} meta={meta} />}
      {view === "overview" && <OverviewPanel f={f} meta={meta} />}
      {view === "redemptions" && <RedemptionsPanel f={f} meta={meta} />}
      {view === "activity" && <ActivityPanel />}
    </div>
  );
}
