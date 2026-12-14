import { db } from "@/lib/db";
import { body, handler, json } from "@/lib/api";
import { audit, requireFinanceViewer, requirePartnerAdmin } from "@/lib/coffee/access";
import { Product } from "@/lib/coffee/schemas";

export const GET = handler(async () => {
  const v = await requireFinanceViewer();
  return json({ products: await db.coffeeProduct.findMany({ where: { merchantId: v.merchantId }, orderBy: [{ isDefault: "desc" }, { name: "asc" }] }) });
});


export const POST = handler(async (req) => {
  const v = await requirePartnerAdmin();
  const i = await body(req, Product);
  const p = await db.$transaction(async (tx) => {
    const first = (await tx.coffeeProduct.count({ where: { merchantId: v.merchantId } })) === 0;
    if (i.isDefault) await tx.coffeeProduct.updateMany({ where: { merchantId: v.merchantId }, data: { isDefault: false } });
    return tx.coffeeProduct.create({ data: { merchantId: v.merchantId, name: i.name, priceCents: i.priceCents, isDefault: i.isDefault ?? first, active: i.active ?? true } });
  });
  await audit(v, "price.create", p.id, { name: p.name, priceCents: p.priceCents });
  return json(p, 201);
});
