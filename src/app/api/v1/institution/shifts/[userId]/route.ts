import { handler, json } from "@/lib/api";
import { requireStaff } from "@/lib/campus/access";
import { clearShift } from "@/lib/shifts";

export const DELETE = handler(async (_req, ctx: RouteContext<"/api/v1/institution/shifts/[userId]">) => {
  const { user, institutionId } = await requireStaff("ADMIN", "HR");
  const { userId } = await ctx.params;
  return json(await clearShift(institutionId, user, userId));
});
