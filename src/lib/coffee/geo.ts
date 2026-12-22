import { z } from "zod";
import { ApiError } from "@/lib/api";
import { outletCheck } from "./distance";

export { distanceM } from "./distance";

/** A till phone's GPS fix, sent with each scan and redeem. */
export const Position = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100_000).optional(),
});
export type Position = z.infer<typeof Position>;

/** Throws unless the phone is at the outlet (outlets without a saved position pass). */
export function checkAtOutlet(loc: { name: string; lat: number | null; lng: number | null; radiusM: number }, pos: Position | undefined) {
  const r = outletCheck(loc, pos);
  if (!r.ok) throw new ApiError(r.status, r.code, r.message);
  return { distanceM: r.distanceM };
}
