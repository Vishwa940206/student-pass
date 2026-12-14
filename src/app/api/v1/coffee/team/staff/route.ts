import { body, handler, json } from "@/lib/api";
import { requirePartnerAdmin } from "@/lib/coffee/access";
import { addStaff, StaffInput } from "@/lib/coffee/team";

/** Create a login (one-time password returned once). */
export const POST = handler(async (req) => {
  const v = await requirePartnerAdmin();
  return json(await addStaff(v, await body(req, StaffInput)), 201);
});
