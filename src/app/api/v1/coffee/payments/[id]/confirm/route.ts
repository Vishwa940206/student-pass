import { handler, json } from "@/lib/api";
import { requireFinanceViewer } from "@/lib/coffee/access";
import { confirmPayment } from "@/lib/coffee/finance";

export const POST = handler(async (_req, ctx: RouteContext<"/api/v1/coffee/payments/[id]/confirm">) => {
  const v = await requireFinanceViewer();
  return json(await confirmPayment(v, (await ctx.params).id));
});
