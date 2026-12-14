import { db } from "@/lib/db";
import { handler, json } from "@/lib/api";
import { requireFinanceViewer, scopeInstitution } from "@/lib/coffee/access";

/** Coupon stock by university and status, plus upload history. */
export const GET = handler(async (req) => {
  const v = await requireFinanceViewer();
  const inst = scopeInstitution(v, new URL(req.url).searchParams.get("institutionId"));
  const [stock, imports, names] = await Promise.all([
    db.coupon.groupBy({ by: ["institutionId", "status"], where: { merchantId: v.merchantId, ...(inst && { institutionId: inst }) }, _count: { _all: true } }),
    v.kind === "institution" ? Promise.resolve([]) : db.couponImport.findMany({ where: { merchantId: v.merchantId }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.institution.findMany({ select: { id: true, name: true } }),
  ]);
  const m = new Map<string, { institutionId: string; name: string; AVAILABLE: number; ASSIGNED: number; USED: number; EXPIRED: number; VOID: number }>();
  for (const s of stock) {
    const r = m.get(s.institutionId) ?? { institutionId: s.institutionId, name: names.find((n) => n.id === s.institutionId)?.name ?? "", AVAILABLE: 0, ASSIGNED: 0, USED: 0, EXPIRED: 0, VOID: 0 };
    r[s.status] = s._count._all; m.set(s.institutionId, r);
  }
  return json({ stock: [...m.values()].sort((a, b) => a.name.localeCompare(b.name)), imports });
});
