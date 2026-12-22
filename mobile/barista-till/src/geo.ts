import * as Location from "expo-location";

/** Kept in step with the website's src/lib/coffee/distance.ts. */
export interface Fix { lat: number; lng: number; accuracy: number }
export const MAX_ACCURACY_ALLOWANCE_M = 100;

export function distanceM(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(bLat - aLat) / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(r(bLng - aLng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function rankOutlets<T extends { lat: number | null; lng: number | null; radiusM: number }>(outlets: T[], fix: Fix | null | undefined) {
  return outlets.map((o) => {
    if (!fix || o.lat == null || o.lng == null) return { o, d: null as number | null, inRange: null as boolean | null };
    const d = distanceM(o.lat, o.lng, fix.lat, fix.lng);
    return { o, d, inRange: d - Math.min(fix.accuracy, MAX_ACCURACY_ALLOWANCE_M) <= o.radiusM };
  }).sort((a, b) => (a.d ?? Infinity) - (b.d ?? Infinity));
}

export const fmtDistance = (d: number) => (d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`);

let last: { fix: Fix; at: number } | null = null;

/** Current position while the app is open (asks once), or undefined if refused/unavailable. Never runs in the background. */
export async function getFix(maxAgeMs = 15_000): Promise<Fix | undefined> {
  if (last && Date.now() - last.at < maxAgeMs) return last.fix;
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") return undefined;
    const p = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<null>((r) => setTimeout(() => r(null), 12_000)),
    ]);
    if (!p) return undefined;
    const fix = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy ?? 50) };
    last = { fix, at: Date.now() };
    return fix;
  } catch {
    return undefined;
  }
}

export const asPosition = (f: Fix | undefined) => (f ? { lat: f.lat, lng: f.lng, accuracy: f.accuracy } : undefined);
