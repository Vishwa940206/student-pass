"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, ApiFailure, authChanged } from "@/lib/client";
import { CafeSignIn } from "./CafeSignIn";
import { TeamPanel } from "./TeamPanel";
import { BaristaMark } from "./BaristaMark";
import { Tabs } from "@/components/Tabs";
import { ActivityPanel, OverviewPanel, RedemptionsPanel, SettlementPanel, type Meta } from "./Finance";
import { CouponsPanel, PricesPanel, TillPanel } from "./CafePanels";
import { useFilters } from "./useFilters";

type Till = { role: "partner-admin" | "partner-staff"; merchant: string; locations: { id: string; name: string }[] };

/** The café's coffee programme: till for staff; dashboard, uploads, prices and settlement for admins. */
export function CafeApp() {
  const [till, setTill] = useState<Till | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [blocked, setBlocked] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState("");
  const f = useFilters();

  const load = useCallback(() => {
    Promise.allSettled([api<Till>("/coffee/till"), api<Meta>("/coffee/meta")]).then(([t, m]) => {
      setTill(t.status === "fulfilled" ? t.value : null);
      setMeta(m.status === "fulfilled" ? m.value : null);
      setBlocked(t.status === "rejected" && m.status === "rejected" ? (t.reason as ApiFailure).status : null);
      setReady(true);
    });
  }, []);
  useEffect(() => { load(); }, [load]);
  const signOut = async () => { await api("/auth/logout", { method: "POST" }).catch(() => {}); authChanged(); load(); };

  if (!ready) return <p className="muted">Loading…</p>;
  if (blocked === 401) return <CafeSignIn onIn={load} />;
  if (blocked || (meta?.viewer === "institution" && !till)) {
    return (
      <div className="card" style={{ padding: 32, maxWidth: 620, display: "flex", flexDirection: "column", gap: 14 }}>
        <span className="eyebrow">Coffee programme</span>
        <h1 className="h-card" style={{ fontSize: 26, margin: 0 }}>{blocked === 401 ? "Café sign in" : meta?.viewer === "institution" ? "This page is for the café" : "Not available for this account"}</h1>
        <p className="muted" style={{ margin: 0 }}>
          {blocked === 401 ? "Café staff and admins sign in here to redeem coffees, upload coupons and see settlements."
            : meta?.viewer === "institution" ? "Your university’s coffee settlement is in the Institution portal, under Barista settlement." : "Ask your café admin or Student Pass to give your account access."}
        </p>
        <div style={{ display: "flex", gap: 8 }}>{meta?.viewer === "institution" && <Link className="btn btn-primary" href="/institution">Open the portal</Link>}<button className="btn btn-ghost" onClick={signOut}>Sign out and use a Barista login</button></div>
      </div>
    );
  }

  const admin = !!meta;
  const tabs: [string, string][] = [
    ...(till ? [["till", "Redeem"] as [string, string]] : []),
    ...(admin ? ([["overview", "Overview"], ["settlement", "Settlement"], ["redemptions", "Redemptions"], ["coupons", "Coupons"], ["prices", "Prices"], ...(meta?.viewer !== "institution" ? [["team", "Outlets & team"]] : []), ["activity", "Activity"]] as [string, string][]) : []),
  ];
  const current = tabs.some(([v]) => v === tab) ? tab : (admin ? "overview" : "till");
  const name = till?.merchant ?? meta?.partner ?? "Café";

  return (
    <>
      <div className="bb-hero">
        <div className="bb-hero-l">
          <BaristaMark />
          <h1 className="bb-title">{till?.role === "partner-staff" ? "Redeem student coffees" : "Coffee programme"}</h1>
          <p className="bb-sub">{till?.role === "partner-staff" ? "Scan a student’s Coffee Redeem QR, check it, then confirm." : `Outlets, coupons, redemptions and what each university owes ${name}.`}{meta?.viewer === "platform" ? " · Viewing as Student Pass admin" : ""}</p>
        </div>
      </div>
      {tabs.length > 1 && <Tabs tabs={tabs} value={current} onChange={setTab} label="Coffee programme sections" />}
      <div style={{ marginTop: 16 }}>
        {current === "till" && till && <a className="bb-app-link" href="/barista/till"><b>Barista Till app</b><span>Open on the outlet phone and add it to the home screen: pick the outlet, scan, serve.</span><em>Open →</em></a>}
        {current === "till" && till && (till.locations.length ? <TillPanel locations={till.locations} /> : <p className="card panel muted">No outlets are redeeming yet. {admin ? "Add one under Outlets & team." : "Ask your Barista admin to add your outlet."}</p>)}
        {current === "team" && <TeamPanel />}
        {current === "overview" && meta && <OverviewPanel f={f} meta={meta} />}
        {current === "settlement" && meta && <SettlementPanel f={f} meta={meta} />}
        {current === "redemptions" && meta && <RedemptionsPanel f={f} meta={meta} />}
        {current === "coupons" && meta && <CouponsPanel meta={meta} />}
        {current === "prices" && meta && <PricesPanel />}
        {current === "activity" && <ActivityPanel />}
      </div>
    </>
  );
}
