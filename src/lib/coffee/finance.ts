import "server-only";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api";
import type { Prisma } from "@/generated/prisma/client";
import { audit, scopeInstitution, type CoffeeViewer } from "./access";
import { allocatePayments, colomboDay, dayKey, dayStart, parseDay, type DayStatus } from "./calc";

export interface Range { from: Date; to: Date } // Colombo days, inclusive

/** ?from=YYYY-MM-DD&to=YYYY-MM-DD, default last 30 days. */
export function rangeOf(sp: URLSearchParams): Range {
  const today = colomboDay();
  const to = parseDay(sp.get("to")) ?? today;
  const from = parseDay(sp.get("from")) ?? new Date(to.getTime() - 29 * 86400000);
  if (from > to) throw new ApiError(400, "BAD_RANGE", "The start date must be on or before the end date");
  if (to.getTime() - from.getTime() > 3 * 366 * 86400000) throw new ApiError(400, "BAD_RANGE", "Choose a range of up to 3 years");
  return { from, to };
}

export interface DayRow {
  institutionId: string; institution: string; day: string;
  redemptions: number; grossCents: number; discountCents: number; payableCents: number; adjustmentsCents: number;
  owedCents: number; paidCents: number; remainingCents: number; status: DayStatus;
  finalized: boolean; finalizedBy: string | null; disputeNote: string | null;
}

/**
 * Per-university daily settlements for university-paid coffees. Figures for open days come
 * live from redemptions; finalised days use their locked totals plus adjustments. Payments are
 * applied oldest day first over all time, then rows are cut to the requested range.
 */
export async function settlementDays(v: CoffeeViewer, range: Range | null, requestedInstitution?: string | null): Promise<{ days: DayRow[]; balances: Balance[] }> {
  const institutionId = scopeInstitution(v, requestedInstitution);
  const where = { merchantId: v.merchantId, payer: "INSTITUTION" as const, ...(institutionId && { institutionId }) };
  const [live, settled, payments, insts] = await Promise.all([
    db.coffeeRedemption.groupBy({ by: ["institutionId", "day"], where, _count: { _all: true }, _sum: { priceCents: true, discountCents: true, payableCents: true } }),
    db.coffeeSettlement.findMany({ where: { merchantId: v.merchantId, ...(institutionId && { institutionId }) }, include: { adjustments: { select: { amountCents: true } } } }),
    db.coffeePayment.groupBy({ by: ["institutionId"], where: { merchantId: v.merchantId, ...(institutionId && { institutionId }) }, _sum: { amountCents: true } }),
    db.institution.findMany({ where: institutionId ? { id: institutionId } : {}, select: { id: true, name: true } }),
  ]);
  const name = new Map(insts.map((i) => [i.id, i.name]));
  const key = (i: string, d: Date) => `${i}|${dayKey(d)}`;
  const rows = new Map<string, Omit<DayRow, "paidCents" | "remainingCents" | "status" | "owedCents"> & { disputed: boolean }>();
  for (const l of live) {
    rows.set(key(l.institutionId, l.day), {
      institutionId: l.institutionId, institution: name.get(l.institutionId) ?? "", day: dayKey(l.day),
      redemptions: l._count._all, grossCents: l._sum.priceCents ?? 0, discountCents: l._sum.discountCents ?? 0, payableCents: l._sum.payableCents ?? 0,
      adjustmentsCents: 0, finalized: false, finalizedBy: null, disputeNote: null, disputed: false,
    });
  }
  for (const s of settled) {
    const k = key(s.institutionId, s.day);
    const base = rows.get(k) ?? { institutionId: s.institutionId, institution: name.get(s.institutionId) ?? "", day: dayKey(s.day), redemptions: 0, grossCents: 0, discountCents: 0, payableCents: 0, adjustmentsCents: 0, finalized: false, finalizedBy: null, disputeNote: null, disputed: false };
    if (s.finalizedAt) Object.assign(base, { redemptions: s.redemptions, grossCents: s.grossCents, discountCents: s.discountCents, payableCents: s.payableCents, finalized: true, finalizedBy: s.finalizedByName });
    base.adjustmentsCents = s.adjustments.reduce((a, x) => a + x.amountCents, 0);
    base.disputed = !!s.disputedAt; base.disputeNote = s.disputedAt ? s.disputeNote : null;
    rows.set(k, base);
  }
  const paid = new Map(payments.map((p) => [p.institutionId, p._sum.amountCents ?? 0]));
  const byInst = new Map<string, typeof rows extends Map<string, infer R> ? R[] : never>();
  for (const r of rows.values()) {
    if (!r.redemptions && !r.adjustmentsCents && !r.finalized && !r.disputed) continue; // nothing to settle (e.g. a resolved dispute on an empty day)
    byInst.set(r.institutionId, [...(byInst.get(r.institutionId) ?? []), r]);
  }
  const all: DayRow[] = [];
  const balances: Balance[] = [];
  for (const [inst, list] of byInst) {
    list.sort((a, b) => a.day.localeCompare(b.day));
    const alloc = allocatePayments(list.map((d) => ({ ...d, owedCents: d.payableCents + d.adjustmentsCents })), paid.get(inst) ?? 0);
    alloc.forEach(({ disputed: _d, ...d }) => { void _d; all.push(d); });
    const owed = alloc.reduce((a, d) => a + d.owedCents, 0);
    balances.push({ institutionId: inst, institution: name.get(inst) ?? "", owedCents: owed, paidCents: paid.get(inst) ?? 0, outstandingCents: owed - (paid.get(inst) ?? 0) });
    paid.delete(inst);
  }
  for (const [inst, p] of paid) balances.push({ institutionId: inst, institution: name.get(inst) ?? "", owedCents: 0, paidCents: p, outstandingCents: -p });
  const lo = range ? dayKey(range.from) : "", hi = range ? dayKey(range.to) : "9999";
  return { days: all.filter((d) => d.day >= lo && d.day <= hi).sort((a, b) => b.day.localeCompare(a.day) || a.institution.localeCompare(b.institution)), balances };
}
export interface Balance { institutionId: string; institution: string; owedCents: number; paidCents: number; outstandingCents: number }

/** Monthly roll-up of day rows. */
export function byMonth(days: DayRow[]) {
  const m = new Map<string, { institutionId: string; institution: string; month: string; days: number; redemptions: number; grossCents: number; discountCents: number; payableCents: number; adjustmentsCents: number; owedCents: number; paidCents: number; remainingCents: number; status: DayStatus }>();
  for (const d of days) {
    const k = `${d.institutionId}|${d.day.slice(0, 7)}`;
    const r = m.get(k) ?? { institutionId: d.institutionId, institution: d.institution, month: d.day.slice(0, 7), days: 0, redemptions: 0, grossCents: 0, discountCents: 0, payableCents: 0, adjustmentsCents: 0, owedCents: 0, paidCents: 0, remainingCents: 0, status: "PAID" as DayStatus };
    r.days++; r.redemptions += d.redemptions; r.grossCents += d.grossCents; r.discountCents += d.discountCents; r.payableCents += d.payableCents;
    r.adjustmentsCents += d.adjustmentsCents; r.owedCents += d.owedCents; r.paidCents += d.paidCents; r.remainingCents += d.remainingCents;
    m.set(k, r);
  }
  for (const r of m.values()) {
    const ds = days.filter((d) => d.institutionId === r.institutionId && d.day.startsWith(r.month));
    r.status = ds.some((d) => d.status === "DISPUTED") ? "DISPUTED" : r.remainingCents <= 0 ? "PAID" : r.paidCents > 0 ? "PARTIALLY_PAID" : "PENDING";
  }
  return [...m.values()].sort((a, b) => b.month.localeCompare(a.month) || a.institution.localeCompare(b.institution));
}

function settlementTarget(v: CoffeeViewer, institutionId: string | undefined, dayStr: string) {
  const inst = scopeInstitution(v, institutionId);
  if (!inst) throw new ApiError(400, "INSTITUTION_REQUIRED", "Choose a university");
  const day = parseDay(dayStr);
  if (!day) throw new ApiError(400, "BAD_DAY", "Choose a day");
  return { inst, day };
}

/** Lock a past day's figures. Institution admins (own university) and platform admins. */
export async function finalize(v: CoffeeViewer, institutionId: string | undefined, dayStr: string) {
  if (v.kind !== "institution" && v.kind !== "platform") throw new ApiError(403, "FORBIDDEN", "Only the university’s admin can finalise a settlement");
  const { inst, day } = settlementTarget(v, institutionId, dayStr);
  if (day >= colomboDay()) throw new ApiError(400, "DAY_OPEN", "Only past days can be finalised (today is still open)");
  return db.$transaction(async (tx) => {
    const existing = await tx.coffeeSettlement.findUnique({ where: { merchantId_institutionId_day: { merchantId: v.merchantId, institutionId: inst, day } } });
    if (existing?.finalizedAt) throw new ApiError(409, "FINALIZED", "This day is already finalised. Use an adjustment to correct it");
    const where = { merchantId: v.merchantId, institutionId: inst, day, payer: "INSTITUTION" as const };
    const agg = await tx.coffeeRedemption.aggregate({ where, _count: { _all: true }, _sum: { priceCents: true, discountCents: true, payableCents: true } });
    const data = {
      redemptions: agg._count._all, grossCents: agg._sum.priceCents ?? 0, discountCents: agg._sum.discountCents ?? 0, payableCents: agg._sum.payableCents ?? 0,
      finalizedAt: new Date(), finalizedById: v.user.id, finalizedByName: v.user.name, disputedAt: null, disputeNote: null,
    };
    const s = await tx.coffeeSettlement.upsert({
      where: { merchantId_institutionId_day: { merchantId: v.merchantId, institutionId: inst, day } },
      create: { merchantId: v.merchantId, institutionId: inst, day, ...data }, update: data,
    });
    await tx.coffeeRedemption.updateMany({ where, data: { settlementId: s.id } });
    await tx.coffeeAudit.create({ data: { merchantId: v.merchantId, institutionId: inst, actorId: v.user.id, actorName: v.user.name, action: "settlement.finalize", entityId: s.id, detail: { day: dayStr, ...data, finalizedAt: undefined } as Prisma.InputJsonValue } });
    return s;
  });
}

/** Flag (or clear, with note = null) a dispute on an open day. Either side's admins. */
export async function dispute(v: CoffeeViewer, institutionId: string | undefined, dayStr: string, note: string | null) {
  const { inst, day } = settlementTarget(v, institutionId, dayStr);
  const k = { merchantId_institutionId_day: { merchantId: v.merchantId, institutionId: inst, day } };
  const existing = await db.coffeeSettlement.findUnique({ where: k });
  if (existing?.finalizedAt) throw new ApiError(409, "FINALIZED", "This day is finalised. Use an adjustment to correct it");
  const data = note ? { disputedAt: new Date(), disputeNote: note } : { disputedAt: null, disputeNote: null };
  await db.coffeeSettlement.upsert({ where: k, create: { merchantId: v.merchantId, institutionId: inst, day, ...data }, update: data });
  await audit(v, note ? "settlement.dispute" : "settlement.resolve", null, { day: dayStr, note }, inst);
}

/** Correct a finalised day with a signed amount. Institution or platform admins. */
export async function adjust(v: CoffeeViewer, institutionId: string | undefined, dayStr: string, amountCents: number, reason: string) {
  if (v.kind !== "institution" && v.kind !== "platform") throw new ApiError(403, "FORBIDDEN", "Only the university’s admin can add adjustments");
  const { inst, day } = settlementTarget(v, institutionId, dayStr);
  const s = await db.coffeeSettlement.findUnique({ where: { merchantId_institutionId_day: { merchantId: v.merchantId, institutionId: inst, day } } });
  if (!s?.finalizedAt) throw new ApiError(409, "NOT_FINALIZED", "Finalise the day first; open days update automatically");
  const a = await db.coffeeAdjustment.create({ data: { settlementId: s.id, amountCents, reason, createdById: v.user.id, createdByName: v.user.name } });
  await audit(v, "settlement.adjust", a.id, { day: dayStr, amountCents, reason }, inst);
  return a;
}

export async function listPayments(v: CoffeeViewer, range: Range | null, requested?: string | null) {
  const inst = scopeInstitution(v, requested);
  return db.coffeePayment.findMany({
    where: { merchantId: v.merchantId, ...(inst && { institutionId: inst }), ...(range && { paidOn: { gte: range.from, lte: range.to } }) },
    orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
    include: { institution: { select: { name: true } } },
  });
}

export async function recordPayment(v: CoffeeViewer, input: { institutionId?: string; amountCents: number; paidOn: string; reference: string; note?: string | null }) {
  if (v.kind !== "institution" && v.kind !== "platform") throw new ApiError(403, "FORBIDDEN", "Payments are recorded by the paying university");
  const inst = scopeInstitution(v, input.institutionId);
  if (!inst) throw new ApiError(400, "INSTITUTION_REQUIRED", "Choose a university");
  const paidOn = parseDay(input.paidOn);
  if (!paidOn || paidOn > colomboDay()) throw new ApiError(400, "BAD_DAY", "Payment date can’t be in the future");
  const p = await db.coffeePayment.create({ data: { merchantId: v.merchantId, institutionId: inst, amountCents: input.amountCents, paidOn, reference: input.reference, note: input.note ?? null, recordedById: v.user.id, recordedByName: v.user.name } });
  await audit(v, "payment.record", p.id, { amountCents: p.amountCents, paidOn: input.paidOn, reference: p.reference }, inst);
  return p;
}

export async function confirmPayment(v: CoffeeViewer, id: string) {
  if (v.kind !== "partner-admin" && v.kind !== "platform") throw new ApiError(403, "FORBIDDEN", "The café confirms payments it has received");
  const p = await db.coffeePayment.findFirst({ where: { id, merchantId: v.merchantId } });
  if (!p) throw new ApiError(404, "NOT_FOUND", "Payment not found");
  if (p.confirmedAt) return p;
  const u = await db.coffeePayment.update({ where: { id }, data: { confirmedAt: new Date(), confirmedById: v.user.id, confirmedByName: v.user.name } });
  await audit(v, "payment.confirm", id, { amountCents: p.amountCents }, p.institutionId);
  return u;
}

export interface RedemptionFilter { range: Range; institutionId?: string | null; locationId?: string | null }
export function redemptionWhere(v: CoffeeViewer, f: RedemptionFilter) {
  const inst = scopeInstitution(v, f.institutionId);
  return {
    merchantId: v.merchantId, day: { gte: f.range.from, lte: f.range.to },
    ...(inst && { institutionId: inst }), ...(f.locationId && { locationId: f.locationId }),
  };
}

export async function listRedemptions(v: CoffeeViewer, f: RedemptionFilter, take = 200) {
  return db.coffeeRedemption.findMany({
    where: redemptionWhere(v, f), orderBy: { createdAt: "desc" }, take,
    select: {
      id: true, ref: true, createdAt: true, day: true, productName: true, priceCents: true, discountBps: true, discountCents: true, payableCents: true, payer: true, staffName: true, settlementId: true, scanDistanceM: true,
      institution: { select: { name: true } }, location: { select: { name: true, companyName: true } },
      student: { select: { studentNumber: true, user: { select: { name: true } } } },
      coupon: { select: { codeLast4: true } },
    },
  });
}

/** Headline numbers for a dashboard. */
export async function overview(v: CoffeeViewer, f: RedemptionFilter) {
  const inst = scopeInstitution(v, f.institutionId);
  const rw = redemptionWhere(v, f);
  const [coupons, byPayer, byDay, byInst, byLoc, settle, confirmed] = await Promise.all([
    db.coupon.groupBy({ by: ["status"], where: { merchantId: v.merchantId, ...(inst && { institutionId: inst }) }, _count: { _all: true } }),
    db.coffeeRedemption.groupBy({ by: ["payer"], where: rw, _count: { _all: true }, _sum: { priceCents: true, discountCents: true, payableCents: true } }),
    db.coffeeRedemption.groupBy({ by: ["day"], where: rw, _count: { _all: true }, _sum: { priceCents: true, discountCents: true, payableCents: true }, orderBy: { day: "asc" } }),
    db.coffeeRedemption.groupBy({ by: ["institutionId"], where: rw, _count: { _all: true }, _sum: { priceCents: true } }),
    db.coffeeRedemption.groupBy({ by: ["locationId"], where: rw, _count: { _all: true }, _sum: { priceCents: true } }),
    settlementDays(v, f.range, f.institutionId),
    db.coffeePayment.aggregate({ where: { merchantId: v.merchantId, ...(inst && { institutionId: inst }), confirmedAt: { not: null } }, _sum: { amountCents: true } }),
  ]);
  const [instNames, locNames] = await Promise.all([
    db.institution.findMany({ where: { id: { in: byInst.map((b) => b.institutionId) } }, select: { id: true, name: true } }),
    db.merchantLocation.findMany({ where: { id: { in: byLoc.map((b) => b.locationId) } }, select: { id: true, name: true } }),
  ]);
  const c = Object.fromEntries(coupons.map((x) => [x.status, x._count._all])) as Record<string, number>;
  const p = (k: "INSTITUTION" | "STUDENT") => byPayer.find((x) => x.payer === k);
  const sum = (k: "priceCents" | "discountCents" | "payableCents") => byPayer.reduce((a, x) => a + (x._sum[k] ?? 0), 0);
  const bal = settle.balances.reduce((a, b) => ({ owed: a.owed + b.owedCents, paid: a.paid + b.paidCents, out: a.out + b.outstandingCents }), { owed: 0, paid: 0, out: 0 });
  return {
    coupons: { total: Object.values(c).reduce((a, n) => a + n, 0), available: c.AVAILABLE ?? 0, assigned: c.ASSIGNED ?? 0, used: c.USED ?? 0, expired: (c.EXPIRED ?? 0) + (c.VOID ?? 0) },
    range: {
      redemptions: byPayer.reduce((a, x) => a + x._count._all, 0),
      grossCents: sum("priceCents"), discountCents: sum("discountCents"),
      institutionPayableCents: p("INSTITUTION")?._sum.payableCents ?? 0,
      studentPaidCents: p("STUDENT")?._sum.payableCents ?? 0,
      days: settle.days,
    },
    daily: byDay.map((d) => ({ day: dayKey(d.day), redemptions: d._count._all, grossCents: d._sum.priceCents ?? 0, discountCents: d._sum.discountCents ?? 0, payableCents: d._sum.payableCents ?? 0 })),
    byInstitution: byInst.map((b) => ({ institutionId: b.institutionId, name: instNames.find((i) => i.id === b.institutionId)?.name ?? "", redemptions: b._count._all, grossCents: b._sum.priceCents ?? 0 })).sort((a, b) => b.redemptions - a.redemptions),
    byOutlet: byLoc.map((b) => ({ locationId: b.locationId, name: locNames.find((i) => i.id === b.locationId)?.name ?? "", redemptions: b._count._all, grossCents: b._sum.priceCents ?? 0 })).sort((a, b) => b.redemptions - a.redemptions),
    balance: { owedCents: bal.owed, paidCents: bal.paid, confirmedCents: confirmed._sum.amountCents ?? 0, outstandingCents: bal.out },
    balances: settle.balances,
  };
}

export { dayStart };
