import { body, handler, json } from "@/lib/api";
import { requirePartnerAdmin } from "@/lib/coffee/access";
import { CompanyInput, updateOutletCompany } from "@/lib/coffee/team";

/** Barista admins (or platform admins): the outlet's company name and bank account. */
export const PUT = handler(async (req, ctx: RouteContext<"/api/v1/coffee/team/outlets/[id]/company">) => {
  const v = await requirePartnerAdmin();
  return json(await updateOutletCompany(v, (await ctx.params).id, await body(req, CompanyInput)));
});
