import { db } from "@/lib/db";
import { handler, json } from "@/lib/api";
import { requireTill } from "@/lib/coffee/access";
import { colomboDay } from "@/lib/coffee/calc";

/** Café staff: their outlets (with today's redemptions) and role. */
export const GET = handler(async () => {
  const v = await requireTill();
  const day = colomboDay();
  const m = await db.merchant.findUnique({
    where: { id: v.merchantId },
    select: { name: true, locations: { where: { inProgramme: true }, orderBy: { name: "asc" }, select: { id: true, name: true, code: true, district: true, lat: true, lng: true, radiusM: true } } },
  });
  const today = await db.coffeeRedemption.groupBy({ by: ["locationId"], where: { merchantId: v.merchantId, day }, _count: { _all: true } });
  const count = new Map(today.map((t) => [t.locationId, t._count._all]));
  return json({
    role: v.kind,
    merchant: m?.name,
    user: { name: v.user.name },
    locations: (m?.locations ?? []).map((l) => ({ ...l, today: count.get(l.id) ?? 0 })),
  });
});
