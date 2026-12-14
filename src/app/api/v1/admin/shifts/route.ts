import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, body, handler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { listShifts, setShifts, ShiftInput } from "@/lib/shifts";

async function institution(id: string | null | undefined) {
  if (!id || !(await db.institution.findUnique({ where: { id }, select: { id: true } }))) {
    throw new ApiError(400, "UNKNOWN_INSTITUTION", "Choose an institution from the list");
  }
  return id;
}

/** Platform admin: shifts for any institution (?institutionId=). */
export const GET = handler(async (req) => {
  await requireUser("ADMIN");
  return json(await listShifts(await institution(new URL(req.url).searchParams.get("institutionId"))));
});

export const PUT = handler(async (req) => {
  const user = await requireUser("ADMIN");
  const { institutionId, ...input } = await body(req, z.object({ institutionId: z.string().min(1) }).and(ShiftInput));
  return json(await setShifts(await institution(institutionId), user, input));
});
