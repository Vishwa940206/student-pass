/**
 * Coffee programme maths. Pure functions (no I/O) so they're unit-tested.
 * Money is in cents. Days are Asia/Colombo calendar days (UTC+05:30, no daylight saving).
 */

export const DEFAULT_DISCOUNT_BPS = 2500; // 25%
export const LIMITS = { week: 1, month: 4, year: 48 } as const;
export const QR_TTL_SECONDS = 60;
export const CONFIRM_GRACE_SECONDS = 120; // a scanned QR can still be confirmed this long after the scan

const OFFSET = (5 * 60 + 30) * 60 * 1000;

/** Partner discount and the remainder (paid by the university or the student). Discount rounds half up. */
export function splitPrice(priceCents: number, discountBps: number) {
  if (!Number.isInteger(priceCents) || priceCents < 0) throw new Error("Bad price");
  if (!Number.isInteger(discountBps) || discountBps < 0 || discountBps > 10000) throw new Error("Bad discount");
  const discountCents = Math.round((priceCents * discountBps) / 10000);
  return { priceCents, discountCents, payableCents: priceCents - discountCents };
}

/** The Colombo calendar day of an instant, as a Date at UTC midnight (what a Postgres DATE holds). */
export function colomboDay(at: Date = new Date()): Date {
  const l = new Date(at.getTime() + OFFSET);
  return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate()));
}
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);
/** "2026-12-15" → Date at UTC midnight; null if not a real date. */
export function parseDay(s: string | null | undefined): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || dayKey(d) !== s ? null : d;
}
/** UTC instant when a Colombo day starts. */
export const dayStart = (day: Date) => new Date(day.getTime() - OFFSET);

/** Starts of the current Colombo week (Monday), month and year, as UTC instants. */
export function periodStarts(now: Date = new Date()) {
  const l = new Date(now.getTime() + OFFSET);
  const y = l.getUTCFullYear(), m = l.getUTCMonth(), d = l.getUTCDate();
  const sinceMonday = (l.getUTCDay() + 6) % 7;
  return {
    week: new Date(Date.UTC(y, m, d - sinceMonday) - OFFSET),
    nextWeek: new Date(Date.UTC(y, m, d - sinceMonday + 7) - OFFSET),
    month: new Date(Date.UTC(y, m, 1) - OFFSET),
    nextMonth: new Date(Date.UTC(y, m + 1, 1) - OFFSET),
    year: new Date(Date.UTC(y, 0, 1) - OFFSET),
    nextYear: new Date(Date.UTC(y + 1, 0, 1) - OFFSET),
  };
}

export type Eligibility =
  | { ok: true }
  | { ok: false; reason: "WEEK" | "MONTH" | "YEAR"; message: string; nextAt: Date };

/** One coffee a week, at most 4 a calendar month and 48 a calendar year. */
export function eligibility(used: { week: number; month: number; year: number }, now: Date = new Date()): Eligibility {
  const p = periodStarts(now);
  const fmt = (d: Date) => new Date(d.getTime() + OFFSET).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  if (used.year >= LIMITS.year) return { ok: false, reason: "YEAR", nextAt: p.nextYear, message: `You’ve had all ${LIMITS.year} coffees for this year. Next one from ${fmt(p.nextYear)}` };
  if (used.month >= LIMITS.month) {
    const next = used.week >= LIMITS.week && p.nextWeek > p.nextMonth ? p.nextWeek : p.nextMonth;
    return { ok: false, reason: "MONTH", nextAt: next, message: `You’ve had all ${LIMITS.month} coffees for this month. Next one from ${fmt(next)}` };
  }
  if (used.week >= LIMITS.week) return { ok: false, reason: "WEEK", nextAt: p.nextWeek, message: `You’ve had this week’s coffee. Next one from ${fmt(p.nextWeek)}` };
  return { ok: true };
}

export type DayStatus = "PENDING" | "PARTIALLY_PAID" | "PAID" | "DISPUTED";

/**
 * Applies a university's total payments to its days oldest-first and returns each day's
 * paid amount and status. `owed` already includes adjustments.
 */
export function allocatePayments<T extends { owedCents: number; disputed?: boolean }>(days: T[], paidCents: number) {
  let left = paidCents;
  return days.map((d) => {
    const paid = Math.max(0, Math.min(d.owedCents, left));
    left -= paid;
    const status: DayStatus = d.disputed ? "DISPUTED" : d.owedCents <= 0 || paid >= d.owedCents ? "PAID" : paid > 0 ? "PARTIALLY_PAID" : "PENDING";
    return { ...d, paidCents: paid, remainingCents: d.owedCents - paid, status };
  });
}
