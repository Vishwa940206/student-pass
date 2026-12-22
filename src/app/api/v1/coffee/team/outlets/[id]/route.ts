import { body, handler, json } from "@/lib/api";
import { requirePartnerAdmin } from "@/lib/coffee/access";
import { updateOutlet } from "@/lib/coffee/team";
import { DISTRICTS } from "@/lib/os/labels";
import { z } from "zod";

const Patch = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  district: z.enum(DISTRICTS as unknown as [string, ...string[]]).optional(),
  inProgramme: z.boolean().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  radiusM: z.number().int().min(30).max(2000).optional(),
}).refine((o) => (o.lat === undefined) === (o.lng === undefined) && (o.lat === null) === (o.lng === null), { message: "Give both latitude and longitude, or clear both", path: ["lat"] });

export const PATCH = handler(async (req, ctx: RouteContext<"/api/v1/coffee/team/outlets/[id]">) => {
  const v = await requirePartnerAdmin();
  return json(await updateOutlet(v, (await ctx.params).id, await body(req, Patch)));
});
