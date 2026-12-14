import { db } from "@/lib/db";
import { handler, json } from "@/lib/api";
import { requireTill } from "@/lib/coffee/access";

/** Café staff: their outlets and role. */
export const GET = handler(async () => {
  const v = await requireTill();
  const m = await db.merchant.findUnique({ where: { id: v.merchantId }, select: { name: true, locations: { where: { inProgramme: true }, orderBy: { name: "asc" }, select: { id: true, name: true, code: true } } } });
  return json({ role: v.kind, merchant: m?.name, locations: m?.locations ?? [] });
});
