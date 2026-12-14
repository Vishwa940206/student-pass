"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiFailure } from "@/lib/client";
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

  useEffect(() => {
    Promise.allSettled([api<Till>("/coffee/till"), api<Meta>("/coffee/meta")]).then(([t, m]) => {
      if (t.status === "fulfilled") setTill(t.value);
      if (m.status === "fulfilled") setMeta(m.value);
      if (t.status === "rejected" && m.status === "rejected") setBlocked((t.reason as ApiFailure).status);
      setReady(true);
    });
  }, []);

  if (!ready) return <p className="muted">Loading…</p>;
  if (blocked || (meta?.viewer === "institution" && !till)) {
    return (
      <div className="card" style={{ padding: 32, maxWidth: 620, display: "flex", flexDirection: "column", gap: 14 }}>
        <span className="eyebrow">Coffee programme</span>
        <h1 className="h-card" style={{ fontSize: 26, margin: 0 }}>{blocked === 401 ? "Café sign in" : meta?.viewer === "institution" ? "This page is for the café" : "Not available for this account"}</h1>
        <p className="muted" style={{ margin: 0 }}>
          {blocked === 401 ? "Café staff and admins sign in here to redeem coffees, upload coupons and see settlements."
            : meta?.viewer === "institution" ? "Your university’s coffee settlement is in the Institution portal, under Barista settlement." : "Ask your café admin or Student Pass to give your account access."}
        </p>
        <div>{blocked === 401 ? <Link className="btn btn-primary" href="/login?next=/barista">Sign in</Link> : meta?.viewer === "institution" ? <Link className="btn btn-primary" href="/institution">Open the portal</Link> : null}</div>
      </div>
    );
  }

  const admin = !!meta;
  const tabs: [string, string][] = [
    ...(till ? [["till", "Redeem"] as [string, string]] : []),
    ...(admin ? ([["overview", "Overview"], ["settlement", "Settlement"], ["redemptions", "Redemptions"], ["coupons", "Coupons"], ["prices", "Prices"], ["activity", "Activity"]] as [string, string][]) : []),
  ];
  const current = tabs.some(([v]) => v === tab) ? tab : (admin ? "overview" : "till");
  const name = till?.merchant ?? meta?.partner ?? "Café";

  return (
    <>
      <div className="sec-head">
        <div className="l"><span className="eyebrow">Coffee programme{meta?.viewer === "platform" ? " · Student Pass admin" : ""}</span><h1 className="h-sec page-title" style={{ margin: 0 }}>{name}.</h1></div>
        <p className="r">{till?.role === "partner-staff" ? "Scan a student’s Coffee Redeem QR, check it, then confirm." : "Coupons, redemptions and what each university owes."}</p>
      </div>
      {tabs.length > 1 && <Tabs tabs={tabs} value={current} onChange={setTab} label="Coffee programme sections" />}
      <div style={{ marginTop: 16 }}>
        {current === "till" && till && <TillPanel locations={till.locations} />}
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
