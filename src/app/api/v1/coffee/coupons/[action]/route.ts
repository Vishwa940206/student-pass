import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/api";
import { requirePartnerAdmin } from "@/lib/coffee/access";
import { analyse, importCoupons } from "@/lib/coffee/imports";
import { MAX_XML_BYTES } from "@/lib/coffee/xml";

const Input = z.object({ xml: z.string().min(1).max(MAX_XML_BYTES), fileName: z.string().trim().max(200).default("upload.xml"), institutionId: z.string().optional().nullable() });

/** POST /coffee/coupons/preview (nothing saved) | import */
export const POST = handler(async (req, ctx: RouteContext<"/api/v1/coffee/coupons/[action]">) => {
  const v = await requirePartnerAdmin();
  const { action } = await ctx.params;
  const i = await body(req, Input);
  if (action === "preview") return json((await analyse(v, i.xml, i.institutionId)).summary);
  if (action === "import") return json(await importCoupons(v, i.xml, i.fileName || "upload.xml", i.institutionId), 201);
  throw new ApiError(404, "NOT_FOUND", "Unknown action");
});
