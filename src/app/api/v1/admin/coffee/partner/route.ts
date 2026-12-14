import { z } from "zod";
import { db } from "@/lib/db";
import { body, handler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { createMerchantStaff, slugify } from "@/lib/merchants";

const Input = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  adminName: z.string().trim().min(2).max(80),
  adminEmail: z.email().trim().toLowerCase(),
});

/**
 * Platform admin: create the coffee partner's main account (business + first admin login),
 * or, if it already exists, another admin login for it. Outlets and till staff are then added
 * by the partner's own admins in /barista.
 */
export const POST = handler(async (req) => {
  const user = await requireUser("ADMIN");
  const i = await body(req, Input);
  let partner = await db.merchant.findFirst({ where: { coffeePartner: true }, select: { id: true, name: true } });
  const created = !partner;
  if (!partner) {
    const name = i.name ?? "Barista";
    let slug = slugify(name);
    if (await db.merchant.findUnique({ where: { slug }, select: { id: true } })) slug = `${slug}-${Date.now().toString(36)}`;
    partner = await db.merchant.create({ data: { name, slug, coffeePartner: true }, select: { id: true, name: true } });
  }
  try {
    const login = await createMerchantStaff(partner.id, i.adminName, i.adminEmail, "ADMIN");
    await db.coffeeAudit.create({ data: { merchantId: partner.id, actorId: user.id, actorName: user.name, action: created ? "partner.create" : "team.add", detail: { name: partner.name, admin: i.adminEmail, role: "ADMIN" } } });
    return json({ partner, ...login }, 201);
  } catch (e) {
    if (created) await db.merchant.delete({ where: { id: partner.id } }); // don't leave an account with no login
    throw e;
  }
});
