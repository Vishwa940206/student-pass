import { handler, json } from "@/lib/api";
import { requireFinanceViewer } from "@/lib/coffee/access";
import { overview, rangeOf } from "@/lib/coffee/finance";

export const GET = handler(async (req) => {
  const v = await requireFinanceViewer();
  const sp = new URL(req.url).searchParams;
  return json(await overview(v, { range: rangeOf(sp), institutionId: sp.get("institutionId"), locationId: sp.get("locationId") }));
});
