/** Great-circle distance in metres (shared by the server check and the till apps). */
export function distanceM(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(bLat - aLat) / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(r(bLng - aLng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** GPS error forgiven on top of an outlet's radius (indoor fixes are often 20–100 m out). */
export const MAX_ACCURACY_ALLOWANCE_M = 100;

export interface Fix { lat: number; lng: number; accuracy: number }
export interface GeoOutlet { id: string; lat: number | null; lng: number | null; radiusM: number }

/** Outlets sorted by distance from the phone, with whether the phone is within range. */
export function rankOutlets<T extends GeoOutlet>(outlets: T[], fix: Fix | null | undefined) {
  return outlets.map((o) => {
    if (!fix || o.lat == null || o.lng == null) return { o, d: null as number | null, inRange: null as boolean | null };
    const d = distanceM(o.lat, o.lng, fix.lat, fix.lng);
    return { o, d, inRange: d - Math.min(fix.accuracy, MAX_ACCURACY_ALLOWANCE_M) <= o.radiusM };
  }).sort((a, b) => (a.d ?? Infinity) - (b.d ?? Infinity));
}

export const fmtDistance = (d: number) => (d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`);

export type OutletCheck =
  | { ok: true; distanceM: number | null }
  | { ok: false; status: 400 | 403; code: "LOCATION_REQUIRED" | "NOT_AT_OUTLET"; message: string };

/**
 * Is the phone at the outlet? Outlets without a saved position aren't checked.
 * A fix's accuracy is forgiven up to MAX_ACCURACY_ALLOWANCE_M on top of the radius.
 */
export function outletCheck(loc: { name: string; lat: number | null; lng: number | null; radiusM: number }, pos: { lat: number; lng: number; accuracy?: number } | undefined): OutletCheck {
  if (loc.lat == null || loc.lng == null) return { ok: true, distanceM: null };
  if (!pos) return { ok: false, status: 400, code: "LOCATION_REQUIRED", message: `Turn on location: ${loc.name} only accepts redemptions from phones at the outlet` };
  const d = distanceM(loc.lat, loc.lng, pos.lat, pos.lng);
  if (d - Math.min(pos.accuracy ?? 0, MAX_ACCURACY_ALLOWANCE_M) > loc.radiusM) {
    return { ok: false, status: 403, code: "NOT_AT_OUTLET", message: `This phone isn’t at ${loc.name} (about ${fmtDistance(d)} away)` };
  }
  return { ok: true, distanceM: Math.round(d) };
}
