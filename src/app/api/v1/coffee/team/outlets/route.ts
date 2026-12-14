import { body, handler, json } from "@/lib/api";
import { requirePartnerAdmin } from "@/lib/coffee/access";
import { addOutlet, OutletInput } from "@/lib/coffee/team";

export const POST = handler(async (req) => {
  const v = await requirePartnerAdmin();
  return json(await addOutlet(v, await body(req, OutletInput)), 201);
});
