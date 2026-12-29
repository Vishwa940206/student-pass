import { db } from "@/lib/db";
import { ApiError, handler } from "@/lib/api";
import { audit, requireFinanceViewer, scopeInstitution } from "@/lib/coffee/access";
import { byMonth, listPayments, listRedemptions, rangeOf, settlementDays } from "@/lib/coffee/finance";
import { csv, lkr, xlsx, type Sheet } from "@/lib/coffee/export";
import { dayKey } from "@/lib/coffee/calc";

const STATUS: Record<string, string> = { PENDING: "Pending", PARTIALLY_PAID: "Partially paid", PAID: "Paid", DISPUTED: "Disputed" };
const colombo = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000).toISOString().replace("T", " ").slice(0, 16);

/** GET /coffee/reports/redemptions|daily|monthly|payments|stock|imports?format=csv|xlsx&from&to&institutionId&locationId */
export const GET = handler(async (req, ctx: RouteContext<"/api/v1/coffee/reports/[kind]">) => {
  const v = await requireFinanceViewer();
  const { kind } = await ctx.params;
  const sp = new URL(req.url).searchParams;
  const format = sp.get("format") === "xlsx" ? "xlsx" : "csv";
  const range = rangeOf(sp);
  const inst = scopeInstitution(v, sp.get("institutionId"));
  const span = `${dayKey(range.from)}_to_${dayKey(range.to)}`;
  let sheet: Sheet;

  if (kind === "redemptions") {
    const rows = await listRedemptions(v, { range, institutionId: inst, locationId: sp.get("locationId") }, 100_000);
    sheet = {
      name: "Redemptions", money: [10, 12, 13, 14],
      headers: ["Ref", "Date & time (Colombo)", "Day", "University", "Student", "Student no.", "Outlet", "Outlet company", "Staff", "Coffee", "Price (LKR)", "Discount %", "Café discount (LKR)", "Payable (LKR)", "Student paid (LKR)", "Paid by", "Coupon", "Settled", "Phone distance from outlet (m)"],
      rows: rows.map((r) => [r.ref, colombo(r.createdAt), dayKey(r.day), r.institution.name, r.student.user.name, r.student.studentNumber, r.location.name, r.location.companyName ?? "", r.staffName, r.productName,
        lkr(r.priceCents), r.discountBps / 100, lkr(r.discountCents), lkr(r.payableCents), lkr(r.payer === "STUDENT" ? r.payableCents : 0),
        r.payer === "INSTITUTION" ? "University" : "Student", v.kind === "institution" ? "" : `…${r.coupon.codeLast4}`, r.settlementId ? "Finalised" : "Open", r.scanDistanceM ?? ""]),
    };
  } else if (kind === "daily" || kind === "monthly") {
    const { days } = await settlementDays(v, range, inst);
    if (kind === "daily") {
      sheet = {
        name: "Daily settlement", money: [4, 5, 6, 7, 8, 9, 10],
        headers: ["Day", "University", "Redemptions", "Status", "Coffee value (LKR)", "Café discount (LKR)", "University payable (LKR)", "Adjustments (LKR)", "Total owed (LKR)", "Paid (LKR)", "Remaining (LKR)", "Finalised by", "Dispute note"],
        rows: days.map((d) => [d.day, d.institution, d.redemptions, STATUS[d.status], lkr(d.grossCents), lkr(d.discountCents), lkr(d.payableCents), lkr(d.adjustmentsCents), lkr(d.owedCents), lkr(d.paidCents), lkr(d.remainingCents), d.finalizedBy ?? "", d.disputeNote ?? ""]),
      };
    } else {
      sheet = {
        name: "Monthly settlement", money: [5, 6, 7, 8, 9, 10, 11],
        headers: ["Month", "University", "Days", "Redemptions", "Status", "Coffee value (LKR)", "Café discount (LKR)", "University payable (LKR)", "Adjustments (LKR)", "Total owed (LKR)", "Paid (LKR)", "Remaining (LKR)"],
        rows: byMonth(days).map((m) => [m.month, m.institution, m.days, m.redemptions, STATUS[m.status], lkr(m.grossCents), lkr(m.discountCents), lkr(m.payableCents), lkr(m.adjustmentsCents), lkr(m.owedCents), lkr(m.paidCents), lkr(m.remainingCents)]),
      };
    }
  } else if (kind === "payments") {
    const rows = await listPayments(v, range, inst);
    sheet = {
      name: "Payments", money: [2],
      headers: ["Paid on", "University", "Amount (LKR)", "Reference", "Note", "Recorded by", "Recorded at", "Confirmed by café", "Confirmed at"],
      rows: rows.map((p) => [dayKey(p.paidOn), p.institution.name, lkr(p.amountCents), p.reference, p.note ?? "", p.recordedByName, colombo(p.createdAt), p.confirmedByName ?? "Not yet", p.confirmedAt ? colombo(p.confirmedAt) : ""]),
    };
  } else if (kind === "stock") {
    const rows = await db.coupon.groupBy({ by: ["institutionId", "status"], where: { merchantId: v.merchantId, ...(inst && { institutionId: inst }) }, _count: { _all: true } });
    const names = await db.institution.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.institutionId))] } }, select: { id: true, name: true } });
    const by = new Map<string, Record<string, number>>();
    rows.forEach((r) => by.set(r.institutionId, { ...(by.get(r.institutionId) ?? {}), [r.status]: r._count._all }));
    sheet = {
      name: "Coupon stock",
      headers: ["University", "Available", "Held by a student", "Used", "Expired", "Void", "Total"],
      rows: [...by].map(([id, s]) => [names.find((n) => n.id === id)?.name ?? id, s.AVAILABLE ?? 0, s.ASSIGNED ?? 0, s.USED ?? 0, s.EXPIRED ?? 0, s.VOID ?? 0, Object.values(s).reduce((a, n) => a + n, 0)]),
    };
  } else if (kind === "imports") {
    if (v.kind === "institution") throw new ApiError(403, "FORBIDDEN", "Upload history is for the café");
    const rows = await db.couponImport.findMany({ where: { merchantId: v.merchantId, createdAt: { gte: new Date(range.from.getTime() - 5.5 * 3600_000), lt: new Date(range.to.getTime() + 86400_000 - 5.5 * 3600_000) } }, orderBy: { createdAt: "desc" } });
    sheet = {
      name: "Coupon uploads",
      headers: ["Uploaded at", "File", "Uploaded by", "Codes in file", "Imported", "Duplicates", "Invalid", "By university"],
      rows: rows.map((r) => [colombo(r.createdAt), r.fileName, r.uploadedByName, r.total, r.imported, r.duplicates, r.invalid, ((r.byInstitution as { name: string; count: number }[]) ?? []).map((b) => `${b.name}: ${b.count}`).join("; ")]),
    };
  } else {
    throw new ApiError(404, "NOT_FOUND", "Unknown report");
  }
  await audit(v, "report.export", null, { kind, format, from: dayKey(range.from), to: dayKey(range.to), institutionId: inst ?? null }, inst);
  const file = `coffee-${kind}-${span}`;
  return format === "xlsx" ? xlsx(sheet, file) : csv(sheet, file);
});
