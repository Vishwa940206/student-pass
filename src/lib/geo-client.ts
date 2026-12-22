"use client";
import type { Fix } from "@/lib/coffee/distance";

let last: { fix: Fix; at: number } | null = null;

/** The phone's current position, or undefined if location is off, refused or unavailable. */
export function getFix(maxAgeMs = 15_000, timeoutMs = 12_000): Promise<Fix | undefined> {
  if (last && Date.now() - last.at < maxAgeMs) return Promise.resolve(last.fix);
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => { const fix = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }; last = { fix, at: Date.now() }; resolve(fix); },
      () => resolve(undefined),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: maxAgeMs },
    );
  });
}
