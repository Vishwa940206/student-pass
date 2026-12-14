import { db } from "@/lib/db";
import { body, handler, json } from "@/lib/api";
import { found } from "@/lib/campus/access";
import { audit, requirePartnerAdmin } from "@/lib/coffee/access";
import { Product } from "@/lib/coffee/schemas";

/** Change a coffee's price or name. Past redemptions keep the price they were sold at. */
export const PATCH = handler(async (req, ctx: RouteContext<"/api/v1/coffee/products/[id]">) => {
  const v = await requirePartnerAdmin();
  const { id } = await ctx.params;
  const before = found(await db.coffeeProduct.findFirst({ where: { id, merchantId: v.merchantId } }), "Coffee");
  const i = await body(req, Product.partial());
  const p = await db.$transaction(async (tx) => {
    if (i.isDefault) await tx.coffeeProduct.updateMany({ where: { merchantId: v.merchantId }, data: { isDefault: false } });
    return tx.coffeeProduct.update({ where: { id }, data: i });
  });
  await audit(v, "price.update", id, { before: { name: before.name, priceCents: before.priceCents, active: before.active }, after: { name: p.name, priceCents: p.priceCents, active: p.active } });
  return json(p);
});
