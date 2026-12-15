import { describe, expect, it } from "vitest";
import { allocatePayments, colomboDay, dayKey, eligibility, parseDay, periodStarts, splitPrice } from "@/lib/coffee/calc";
import { parseCouponXml } from "@/lib/coffee/xml";

describe("splitPrice", () => {
  it("LKR 1,000 at 25% → 250 discount, 750 payable", () => {
    expect(splitPrice(100000, 2500)).toEqual({ priceCents: 100000, discountCents: 25000, payableCents: 75000 });
  });
  it("rounds the discount half up and keeps the total exact", () => {
    const r = splitPrice(99999, 2500);
    expect(r.discountCents + r.payableCents).toBe(99999);
    expect(r.discountCents).toBe(25000);
  });
  it("refuses nonsense", () => {
    expect(() => splitPrice(-1, 2500)).toThrow();
    expect(() => splitPrice(1000, 10001)).toThrow();
  });
});

describe("Colombo days and periods", () => {
  it("19:00 UTC is already the next day in Colombo", () => {
    expect(dayKey(colomboDay(new Date("2026-12-15T19:00:00Z")))).toBe("2026-12-16");
    expect(dayKey(colomboDay(new Date("2026-12-15T18:00:00Z")))).toBe("2026-12-15");
  });
  it("weeks start Monday 00:00 Colombo", () => {
    // Wed 16 Dec 2026, noon Colombo
    const p = periodStarts(new Date("2026-12-16T06:30:00Z"));
    expect(p.week.toISOString()).toBe("2026-12-13T18:30:00.000Z"); // Mon 14 Dec 00:00 +05:30
    expect(p.month.toISOString()).toBe("2026-11-30T18:30:00.000Z");
    expect(p.nextYear.toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
  it("parseDay rejects impossible dates", () => {
    expect(parseDay("2026-02-30")).toBeNull();
    expect(parseDay("2026-12-15")?.toISOString()).toBe("2026-12-15T00:00:00.000Z");
  });
});

describe("eligibility: 1 a week, 4 a month, 48 a year", () => {
  const now = new Date("2026-12-16T06:30:00Z");
  it("allows the first coffee", () => expect(eligibility({ week: 0, month: 0, year: 0 }, now).ok).toBe(true));
  it("blocks a second one this week", () => {
    const e = eligibility({ week: 1, month: 1, year: 1 }, now);
    expect(e.ok).toBe(false);
    if (!e.ok) { expect(e.reason).toBe("WEEK"); expect(e.message).toMatch(/Mon 21 Dec/); }
  });
  it("blocks a 5th week in a month", () => {
    const e = eligibility({ week: 0, month: 4, year: 20 }, now);
    expect(!e.ok && e.reason).toBe("MONTH");
  });
  it("blocks after 48 in a year", () => {
    const e = eligibility({ week: 0, month: 0, year: 48 }, now);
    expect(!e.ok && e.reason).toBe("YEAR");
  });
});

describe("allocatePayments", () => {
  it("pays oldest days first", () => {
    const r = allocatePayments([{ owedCents: 75000 }, { owedCents: 75000 }, { owedCents: 75000 }], 100000);
    expect(r.map((d) => d.status)).toEqual(["PAID", "PARTIALLY_PAID", "PENDING"]);
    expect(r.map((d) => d.remainingCents)).toEqual([0, 50000, 75000]);
  });
  it("disputed days say so", () => {
    expect(allocatePayments([{ owedCents: 100, disputed: true }], 0)[0].status).toBe("DISPUTED");
  });
});

describe("parseCouponXml", () => {
  it("reads child elements and inherited university", () => {
    const r = parseCouponXml(`<?xml version="1.0"?><coupons university="Inspire College">
      <coupon><code>BRS-AAAA-0001</code><category>Standard coffee</category><discount>25</discount><expiry>2027-06-30</expiry></coupon>
      <coupon code="BRS-AAAA-0002" university="IC"/>
    </coupons>`);
    expect(r.error).toBeUndefined();
    expect(r.entries.map((e) => [e.code, e.university, e.discountBps])).toEqual([["BRS-AAAA-0001", "Inspire College", 2500], ["BRS-AAAA-0002", "IC", undefined]]);
    expect(r.entries[0].expiresAt?.toISOString()).toBe("2027-06-30T18:29:59.000Z");
  });
  it("reads university wrappers and bare codes", () => {
    const r = parseCouponXml(`<batch><university name="APIIT"><code>X1Y2Z3W4</code><code>X1Y2Z3W5</code></university></batch>`);
    expect(r.entries.map((e) => [e.code, e.university])).toEqual([["X1Y2Z3W4", "APIIT"], ["X1Y2Z3W5", "APIIT"]]);
  });
  it("reports invalid rows without failing the file", () => {
    const r = parseCouponXml(`<coupons><coupon><code>ok-code-1</code></coupon><coupon><code>!!</code></coupon><coupon><code>ok-code-2</code><discount>150</discount></coupon></coupons>`);
    expect(r.entries).toHaveLength(1);
    expect(r.invalid.map((i) => i.index)).toEqual([2, 3]);
  });
  it("refuses broken XML and entity tricks", () => {
    expect(parseCouponXml("<coupons><coupon>").error).toMatch(/valid XML/);
    expect(parseCouponXml(`<!DOCTYPE x [<!ENTITY a "aaaa">]><coupons><code>&a;</code></coupons>`).error).toMatch(/DOCTYPE/);
    expect(parseCouponXml("<coupons/>").error).toMatch(/No coupons/);
  });
});

describe("next coffee date at month end", () => {
  // Wed 30 Dec 2026, 10:00 Colombo: next month starts Fri 1 Jan, next week Mon 4 Jan.
  const now = new Date("2026-12-30T04:30:00Z");
  it("month used up but not this week: next one on the 1st", () => {
    const e = eligibility({ week: 0, month: 4, year: 20 }, now);
    expect(e.ok).toBe(false);
    if (!e.ok) expect(e.nextAt.toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
  it("month and this week used up: wait for Monday", () => {
    const e = eligibility({ week: 1, month: 4, year: 20 }, now);
    expect(e.ok).toBe(false);
    if (!e.ok) expect(e.nextAt.toISOString()).toBe("2027-01-03T18:30:00.000Z");
  });
});
