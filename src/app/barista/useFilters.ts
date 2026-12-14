"use client";
import { useMemo, useState } from "react";

const OFFSET = 5.5 * 3600_000;
export const colomboToday = () => new Date(Date.now() + OFFSET).toISOString().slice(0, 10);
const shift = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);

export type Preset = "today" | "yesterday" | "7d" | "30d" | "month" | "custom";
export const PRESETS: [Preset, string][] = [["today", "Today"], ["yesterday", "Yesterday"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["month", "This month"], ["custom", "Custom"]];

export function useFilters(initial: Preset = "30d") {
  const [preset, setPreset] = useState<Preset>(initial);
  const [custom, setCustom] = useState({ from: shift(colomboToday(), -29), to: colomboToday() });
  const [institutionId, setInstitutionId] = useState("");
  const [locationId, setLocationId] = useState("");
  const { from, to } = useMemo(() => {
    const t = colomboToday();
    switch (preset) {
      case "today": return { from: t, to: t };
      case "yesterday": return { from: shift(t, -1), to: shift(t, -1) };
      case "7d": return { from: shift(t, -6), to: t };
      case "30d": return { from: shift(t, -29), to: t };
      case "month": return { from: `${t.slice(0, 8)}01`, to: t };
      default: return custom;
    }
  }, [preset, custom]);
  const qs = new URLSearchParams({ from, to, ...(institutionId && { institutionId }), ...(locationId && { locationId }) }).toString();
  return { preset, setPreset, custom, setCustom, institutionId, setInstitutionId, locationId, setLocationId, from, to, qs };
}
export type Filters = ReturnType<typeof useFilters>;
