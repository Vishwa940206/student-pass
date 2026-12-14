import { handler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { found } from "@/lib/campus/access";
import { db } from "@/lib/db";
import { clearShift } from "@/lib/shifts";

export const DELETE = handler(async (_req, ctx: RouteContext<"/api/v1/admin/shifts/[userId]">) => {
  const user = await requireUser("ADMIN");
  const { userId } = await ctx.params;
  const s = found(await db.institutionStaff.findUnique({ where: { userId }, select: { institutionId: true } }), "Staff member");
  return json(await clearShift(s.institutionId, user, userId));
});
