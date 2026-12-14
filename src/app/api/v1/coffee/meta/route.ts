import { db } from "@/lib/db";
import { handler, json } from "@/lib/api";
import { requireFinanceViewer } from "@/lib/coffee/access";
import { encryptionConfigured } from "@/lib/crypto";

/** Filters and context for the coffee dashboards. */
export const GET = handler(async () => {
  const v = await requireFinanceViewer();
  const [m, sponsors, insts] = await Promise.all([
    db.merchant.findUnique({ where: { id: v.merchantId }, select: { name: true, locations: { orderBy: { name: "asc" }, select: { id: true, name: true } } } }),
    db.coffeeSponsor.findMany({ where: { merchantId: v.merchantId }, select: { institutionId: true } }),
    db.institution.findMany({ where: v.kind === "institution" ? { id: v.institutionId } : {}, orderBy: { name: "asc" }, select: { id: true, name: true, shortName: true } }),
  ]);
  const sp = new Set(sponsors.map((s) => s.institutionId));
  return json({
    viewer: v.kind, partner: m?.name, locations: m?.locations ?? [],
    institutions: insts.map((i) => ({ ...i, sponsored: sp.has(i.id) })),
    canUpload: v.kind !== "institution", canFinalize: v.kind === "institution" || v.kind === "platform",
    canRecordPayments: v.kind === "institution" || v.kind === "platform", canConfirmPayments: v.kind !== "institution",
    encryption: encryptionConfigured(),
  });
});
