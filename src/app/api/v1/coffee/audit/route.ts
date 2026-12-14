import { db } from "@/lib/db";
import { handler, json } from "@/lib/api";
import { requireFinanceViewer } from "@/lib/coffee/access";

export const GET = handler(async () => {
  const v = await requireFinanceViewer();
  const rows = await db.coffeeAudit.findMany({
    where: { merchantId: v.merchantId, ...(v.kind === "institution" && { institutionId: v.institutionId }) },
    orderBy: { createdAt: "desc" }, take: 100,
  });
  return json({ audit: rows });
});
