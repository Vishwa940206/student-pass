import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/api";
import { requireFinanceViewer } from "@/lib/coffee/access";
import { listPayments, recordPayment } from "@/lib/coffee/finance";
import { parseDay } from "@/lib/coffee/calc";

export const GET = handler(async (req) => {
  const v = await requireFinanceViewer();
  const sp = new URL(req.url).searchParams;
  const from = parseDay(sp.get("from")), to = parseDay(sp.get("to"));
  const rows = await listPayments(v, from && to ? { from, to } : null, sp.get("institutionId"));
  return json({ payments: rows.map((p) => ({ ...p, paidOn: p.paidOn.toISOString().slice(0, 10) })) });
});

export const POST = handler(async (req) => {
  const v = await requireFinanceViewer();
  if (v.kind !== "institution" && v.kind !== "platform") throw new ApiError(403, "FORBIDDEN", "Payments are recorded by the paying university");
  const i = await body(req, z.object({
    institutionId: z.string().optional(),
    amountCents: z.number().int().positive().max(1_000_000_000),
    paidOn: z.string(),
    reference: z.string().trim().min(2).max(100),
    note: z.string().trim().max(500).optional().nullable(),
  }));
  return json(await recordPayment(v, i), 201);
});
