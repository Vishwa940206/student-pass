import { z } from "zod";
import { body, handler, json } from "@/lib/api";
import { requirePartnerAdmin } from "@/lib/coffee/access";
import { removeStaff, setRole } from "@/lib/coffee/team";

export const PATCH = handler(async (req, ctx: RouteContext<"/api/v1/coffee/team/staff/[userId]">) => {
  const v = await requirePartnerAdmin();
  const { role } = await body(req, z.object({ role: z.enum(["ADMIN", "STAFF"]) }));
  await setRole(v, (await ctx.params).userId, role);
  return json({ ok: true });
});

export const DELETE = handler(async (_req, ctx: RouteContext<"/api/v1/coffee/team/staff/[userId]">) => {
  const v = await requirePartnerAdmin();
  await removeStaff(v, (await ctx.params).userId);
  return json({ ok: true });
});
