import { body, handler, json } from "@/lib/api";
import { requireStaff } from "@/lib/campus/access";
import { listShifts, setShifts, ShiftInput } from "@/lib/shifts";

/** Everyone's shifts at this institution, plus recent changes. Admins and HR. */
export const GET = handler(async () => {
  const { institutionId } = await requireStaff("ADMIN", "HR");
  return json(await listShifts(institutionId));
});

/** Set the same shift for one or more staff. */
export const PUT = handler(async (req) => {
  const { user, institutionId } = await requireStaff("ADMIN", "HR");
  return json(await setShifts(institutionId, user, await body(req, ShiftInput)));
});
