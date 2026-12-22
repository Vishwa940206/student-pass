import { describe, expect, it } from "vitest";
import { distanceM, outletCheck, rankOutlets } from "@/lib/coffee/distance";

const checkAtOutlet = (l: Parameters<typeof outletCheck>[0], p: Parameters<typeof outletCheck>[1]) => {
  const r = outletCheck(l, p);
  if (!r.ok) throw new Error(r.message);
  return r;
};

// Two points in Colombo ~111 m apart (0.001° of latitude).
const KOL = { name: "Kollupitiya", lat: 6.9100, lng: 79.8500, radiusM: 150 };

describe("outlet location check", () => {
  it("measures distance", () => {
    expect(Math.round(distanceM(6.91, 79.85, 6.911, 79.85))).toBe(111);
  });
  it("accepts a phone inside the radius", () => {
    expect(checkAtOutlet(KOL, { lat: 6.911, lng: 79.85, accuracy: 10 }).distanceM).toBe(111);
  });
  it("forgives GPS error up to 100 m, no more", () => {
    // 222 m away, radius 150: OK with 80 m accuracy, refused with 10 m.
    expect(() => checkAtOutlet(KOL, { lat: 6.912, lng: 79.85, accuracy: 80 })).not.toThrow();
    expect(() => checkAtOutlet(KOL, { lat: 6.912, lng: 79.85, accuracy: 10 })).toThrow(/isn’t at Kollupitiya/);
    // A wildly inaccurate fix doesn't buy unlimited range.
    expect(() => checkAtOutlet(KOL, { lat: 6.93, lng: 79.85, accuracy: 5000 })).toThrow(/km away/);
  });
  it("requires location when the outlet has a saved position", () => {
    expect(() => checkAtOutlet(KOL, undefined)).toThrow(/Turn on location/);
  });
  it("doesn't check outlets without a saved position", () => {
    expect(checkAtOutlet({ name: "X", lat: null, lng: null, radiusM: 150 }, undefined).distanceM).toBeNull();
  });
  it("ranks outlets nearest first and flags the one in range", () => {
    const r = rankOutlets([{ id: "far", lat: 6.95, lng: 79.85, radiusM: 150 }, { id: "near", ...KOL }, { id: "unset", lat: null, lng: null, radiusM: 150 }], { lat: 6.9101, lng: 79.85, accuracy: 15 });
    expect(r.map((x) => x.o.id)).toEqual(["near", "far", "unset"]);
    expect(r.map((x) => x.inRange)).toEqual([true, false, null]);
  });
});
