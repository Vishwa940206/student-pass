import { body, handler, json } from "@/lib/api";
import { requirePartnerAdmin } from "@/lib/coffee/access";
import { OutletInput, updateOutlet } from "@/lib/coffee/team";
import { z } from "zod";

export const PATCH = handler(async (req, ctx: RouteContext<"/api/v1/coffee/team/outlets/[id]">) => {
  const v = await requirePartnerAdmin();
  const i = await body(req, OutletInput.pick({ name: true, district: true }).partial().extend({ inProgramme: z.boolean().optional() }));
  return json(await updateOutlet(v, (await ctx.params).id, i));
});
