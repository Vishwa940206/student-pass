import { handler, json } from "@/lib/api";
import { requireFinanceViewer } from "@/lib/coffee/access";
import { byMonth, rangeOf, settlementDays } from "@/lib/coffee/finance";

export const GET = handler(async (req) => {
  const v = await requireFinanceViewer();
  const sp = new URL(req.url).searchParams;
  const { days, balances } = await settlementDays(v, rangeOf(sp), sp.get("institutionId"));
  return json({ days, months: byMonth(days), balances });
});
