import { handler, json } from "@/lib/api";
import { requireFinanceViewer } from "@/lib/coffee/access";
import { listRedemptions, rangeOf } from "@/lib/coffee/finance";

export const GET = handler(async (req) => {
  const v = await requireFinanceViewer();
  const sp = new URL(req.url).searchParams;
  const rows = await listRedemptions(v, { range: rangeOf(sp), institutionId: sp.get("institutionId"), locationId: sp.get("locationId") });
  return json({ redemptions: rows.map((r) => ({ ...r, day: r.day.toISOString().slice(0, 10), code: v.kind === "institution" ? undefined : `…${r.coupon.codeLast4}`, coupon: undefined })) });
});
