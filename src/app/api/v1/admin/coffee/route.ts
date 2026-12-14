import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, body, handler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";

/** Platform admin: coffee programme setup. */
export const GET = handler(async () => {
  await requireUser("ADMIN");
  const [merchants, institutions, sponsors] = await Promise.all([
    db.merchant.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, coffeePartner: true, staff: { select: { merchantRole: true, user: { select: { id: true, name: true, email: true } } } } },
    }),
    db.institution.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, shortName: true } }),
    db.coffeeSponsor.findMany({ select: { merchantId: true, institutionId: true } }),
  ]);
  const partner = merchants.find((m) => m.coffeePartner) ?? null;
  return json({
    partnerId: partner?.id ?? null,
    merchants: merchants.map((m) => ({ id: m.id, name: m.name, staff: m.staff.map((s) => ({ ...s.user, merchantRole: s.merchantRole })) })),
    institutions,
    sponsorIds: sponsors.filter((s) => s.merchantId === partner?.id).map((s) => s.institutionId),
  });
});

/** Choose the café and which universities pay the remainder for their students. */
export const PUT = handler(async (req) => {
  const user = await requireUser("ADMIN");
  const raw = await body(req, z.object({ partnerId: z.string().min(1).optional(), sponsorIds: z.array(z.string()).max(500) }));
  const partnerId = raw.partnerId ?? (await db.merchant.findFirst({ where: { coffeePartner: true }, select: { id: true } }))?.id;
  if (!partnerId) throw new ApiError(400, "NO_PARTNER", "Create the café account first");
  const i = { ...raw, partnerId };
  if (!(await db.merchant.findUnique({ where: { id: i.partnerId }, select: { id: true } }))) throw new ApiError(400, "UNKNOWN_MERCHANT", "Choose a merchant");
  const current = await db.merchant.findFirst({ where: { coffeePartner: true }, select: { id: true } });
  if (current && current.id !== i.partnerId && (await db.coupon.count({ where: { merchantId: current.id } })) > 0) {
    throw new ApiError(409, "PARTNER_HAS_COUPONS", "The current coffee partner already has coupons, so it can’t be switched");
  }
  const insts = await db.institution.count({ where: { id: { in: i.sponsorIds } } });
  if (insts !== new Set(i.sponsorIds).size) throw new ApiError(400, "UNKNOWN_INSTITUTION", "Unknown university in the list");
  await db.$transaction([
    db.merchant.updateMany({ where: { coffeePartner: true, id: { not: i.partnerId } }, data: { coffeePartner: false } }),
    db.merchant.update({ where: { id: i.partnerId }, data: { coffeePartner: true } }),
    db.coffeeSponsor.deleteMany({ where: { merchantId: i.partnerId, institutionId: { notIn: i.sponsorIds } } }),
    db.coffeeSponsor.createMany({ data: i.sponsorIds.map((institutionId) => ({ merchantId: i.partnerId, institutionId })), skipDuplicates: true }),
    db.coffeeAudit.create({ data: { merchantId: i.partnerId, actorId: user.id, actorName: user.name, action: "programme.setup", detail: { sponsorIds: i.sponsorIds } } }),
  ]);
  return json({ ok: true });
});
