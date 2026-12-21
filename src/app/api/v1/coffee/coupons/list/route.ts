import { db } from "@/lib/db";
import { handler, json } from "@/lib/api";
import { requireFinanceViewer, scopeInstitution } from "@/lib/coffee/access";
import { codeHash } from "@/lib/coffee/imports";
import type { CouponStatus, Prisma } from "@/generated/prisma/client";

const STATUSES = ["AVAILABLE", "ASSIGNED", "USED", "EXPIRED", "VOID"] as const;
const PAGE = 50;

/**
 * Coupon-by-coupon list: which codes are used and which aren't. Codes are shown by their last 4
 * characters only; a full code can be searched (matched by hash, never decrypted).
 */
export const GET = handler(async (req) => {
  const v = await requireFinanceViewer();
  const sp = new URL(req.url).searchParams;
  const inst = scopeInstitution(v, sp.get("institutionId"));
  const status = sp.get("status");
  const q = (sp.get("q") ?? "").trim();
  const page = Math.max(0, Math.min(10_000, Number(sp.get("page")) || 0));

  const where: Prisma.CouponWhereInput = { merchantId: v.merchantId, ...(inst && { institutionId: inst }) };
  if (status === "UNUSED") where.status = { in: ["AVAILABLE", "ASSIGNED"] };
  else if (status && (STATUSES as readonly string[]).includes(status)) where.status = status as CouponStatus;
  if (q) {
    const last4 = q.replace(/^…/, "");
    where.OR = [{ codeHash: codeHash(v.merchantId, q) }, ...(last4.length >= 2 && last4.length <= 4 ? [{ codeLast4: { endsWith: last4, mode: "insensitive" as const } }] : [])];
  }

  const [total, rows] = await Promise.all([
    db.coupon.count({ where }),
    db.coupon.findMany({
      where, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: page * PAGE, take: PAGE,
      select: {
        id: true, codeLast4: true, status: true, discountBps: true, expiresAt: true, createdAt: true, assignedAt: true,
        institution: { select: { name: true } }, product: { select: { name: true } },
        import: { select: { fileName: true } },
        redemption: { select: { createdAt: true, ref: true, payableCents: true, priceCents: true, location: { select: { name: true } }, student: { select: { user: { select: { name: true } } } } } },
        assignedTo: { select: { user: { select: { name: true } } } },
      },
    }),
  ]);
  return json({
    total, page, pageSize: PAGE,
    coupons: rows.map((c) => ({
      id: c.id, code: `…${c.codeLast4}`, status: c.status, discountBps: c.discountBps, expiresAt: c.expiresAt, uploadedAt: c.createdAt,
      university: c.institution.name, coffee: c.product?.name ?? null, file: c.import.fileName,
      heldBy: c.status === "ASSIGNED" ? c.assignedTo?.user.name ?? null : null,
      redeemed: c.redemption ? { at: c.redemption.createdAt, ref: c.redemption.ref, outlet: c.redemption.location.name, student: c.redemption.student.user.name, priceCents: c.redemption.priceCents, payableCents: c.redemption.payableCents } : null,
    })),
  });
});
