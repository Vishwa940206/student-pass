import { z } from "zod";
import { db } from "@/lib/db";
import { body, handler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { found } from "@/lib/campus/access";

/** Platform admin: make a merchant login an admin (coupons, prices, reports) or till staff. */
export const PATCH = handler(async (req, ctx: RouteContext<"/api/v1/admin/merchants/[id]/staff/[userId]">) => {
  await requireUser("ADMIN");
  const { id, userId } = await ctx.params;
  found(await db.merchantStaff.findFirst({ where: { userId, merchantId: id }, select: { userId: true } }), "Staff member");
  const { merchantRole } = await body(req, z.object({ merchantRole: z.enum(["ADMIN", "STAFF"]) }));
  await db.merchantStaff.update({ where: { userId }, data: { merchantRole } });
  return json({ ok: true });
});
