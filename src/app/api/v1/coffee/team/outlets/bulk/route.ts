import { body, handler, json } from "@/lib/api";
import { requirePartnerAdmin } from "@/lib/coffee/access";
import { BulkInput, bulkOutlets } from "@/lib/coffee/team";

/** Barista admins: check (dryRun) or add many outlets at once. All-or-nothing. */
export const POST = handler(async (req) => {
  const v = await requirePartnerAdmin();
  const i = await body(req, BulkInput);
  return json(await bulkOutlets(v, i.rows, i.dryRun), i.dryRun ? 200 : 201);
});
