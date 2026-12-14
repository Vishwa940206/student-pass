import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/api";
import { requireFinanceViewer } from "@/lib/coffee/access";
import { adjust, dispute, finalize } from "@/lib/coffee/finance";

const Day = z.object({ institutionId: z.string().optional(), day: z.string() });

/** POST /coffee/settlements/finalize | dispute | adjust */
export const POST = handler(async (req, ctx: RouteContext<"/api/v1/coffee/settlements/[action]">) => {
  const v = await requireFinanceViewer();
  const { action } = await ctx.params;
  if (action === "finalize") { const i = await body(req, Day); return json(await finalize(v, i.institutionId, i.day)); }
  if (action === "dispute") {
    const i = await body(req, Day.extend({ note: z.string().trim().min(3).max(500).nullable() }));
    await dispute(v, i.institutionId, i.day, i.note);
    return json({ ok: true });
  }
  if (action === "adjust") {
    const i = await body(req, Day.extend({ amountCents: z.number().int().refine((n) => n !== 0 && Math.abs(n) <= 100_000_000, "Enter a non-zero amount"), reason: z.string().trim().min(3).max(500) }));
    return json(await adjust(v, i.institutionId, i.day, i.amountCents, i.reason), 201);
  }
  throw new ApiError(404, "NOT_FOUND", "Unknown action");
});
