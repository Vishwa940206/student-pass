import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { checkAtOutlet, distanceM, type Position } from "./geo";
import { ApiError } from "@/lib/api";
import { humanCode } from "@/lib/codes";
import { limit } from "@/lib/rate-limit";
import type { CurrentUser } from "@/lib/auth/session";
import { coffeePartner } from "./access";
import { CONFIRM_GRACE_SECONDS, DEFAULT_DISCOUNT_BPS, QR_TTL_SECONDS, colomboDay, eligibility, periodStarts, splitPrice } from "./calc";

type Tx = Prisma.TransactionClient;
const TOKEN_PREFIX = "BC1.";
export const hashToken = (t: string) => createHash("sha256").update(t).digest("base64url");

// ───────────── Student side ─────────────

async function studentOf(user: CurrentUser) {
  const p = await db.studentProfile.findUnique({
    where: { userId: user.id },
    select: { id: true, institutionId: true, verificationStatus: true, validUntil: true, passState: true, institution: { select: { name: true, shortName: true, displayName: true, brandColor: true, logoUpdatedAt: true } } },
  });
  if (!p) throw new ApiError(404, "NO_PASS", "No student profile");
  if (p.verificationStatus !== "VERIFIED") throw new ApiError(403, "NOT_VERIFIED", "Coffee Redeem opens once your university verifies you");
  if (p.validUntil && p.validUntil < new Date()) throw new ApiError(403, "EXPIRED", "Your pass has expired");
  if (p.passState === "FROZEN") throw new ApiError(423, "PASS_FROZEN", "Your pass is frozen. Unfreeze it to redeem");
  return p;
}

async function usedCounts(tx: Tx | typeof db, studentId: string, now = new Date()) {
  const p = periodStarts(now);
  const [week, month, year] = await Promise.all([
    tx.coffeeRedemption.count({ where: { studentId, createdAt: { gte: p.week } } }),
    tx.coffeeRedemption.count({ where: { studentId, createdAt: { gte: p.month } } }),
    tx.coffeeRedemption.count({ where: { studentId, createdAt: { gte: p.year } } }),
  ]);
  return { week, month, year };
}

async function priceFor(tx: Tx | typeof db, merchantId: string, productId: string | null) {
  const product = productId
    ? await tx.coffeeProduct.findFirst({ where: { id: productId, active: true } })
    : null;
  return product ?? tx.coffeeProduct.findFirst({ where: { merchantId, active: true }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] });
}

const isSponsor = async (tx: Tx | typeof db, merchantId: string, institutionId: string) =>
  !!(await tx.coffeeSponsor.findUnique({ where: { merchantId_institutionId: { merchantId, institutionId } }, select: { merchantId: true } }));

/** Everything the Coffee Redeem page shows. */
export async function coffeeState(user: CurrentUser) {
  const s = await studentOf(user);
  const partner = await coffeePartner();
  if (!partner) return { available: false as const, message: "Coffee Redeem isn’t available yet." };
  const now = new Date();
  const [used, sponsored, coupon, pool, history] = await Promise.all([
    usedCounts(db, s.id, now),
    isSponsor(db, partner.id, s.institutionId),
    db.coupon.findFirst({ where: { assignedToId: s.id, status: "ASSIGNED", merchantId: partner.id }, select: { productId: true, discountBps: true, expiresAt: true } }),
    db.coupon.count({ where: { merchantId: partner.id, institutionId: s.institutionId, status: "AVAILABLE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } }),
    db.coffeeRedemption.findMany({
      where: { studentId: s.id }, orderBy: { createdAt: "desc" }, take: 30,
      select: { ref: true, createdAt: true, productName: true, priceCents: true, payableCents: true, payer: true, location: { select: { name: true } } },
    }),
  ]);
  const product = await priceFor(db, partner.id, coupon?.productId ?? null);
  const split = product ? splitPrice(product.priceCents, coupon?.discountBps ?? DEFAULT_DISCOUNT_BPS) : null;
  const elig = eligibility(used, now);
  return {
    available: true as const,
    partner: partner.name,
    institution: s.institution.name,
    brand: {
      short: s.institution.displayName ?? s.institution.name,
      color: s.institution.brandColor,
      logoUrl: s.institution.logoUpdatedAt ? `/api/v1/institutions/${s.institutionId}/logo?v=${s.institution.logoUpdatedAt.getTime()}` : null,
    },
    sponsored,
    used,
    limits: { week: 1, month: 4, year: 48 },
    eligible: elig.ok,
    blockedMessage: elig.ok ? null : elig.message,
    nextAt: elig.ok ? null : elig.nextAt.toISOString(),
    hasCoupon: !!coupon || pool > 0,
    coffee: product && split ? { name: product.name, priceCents: split.priceCents, discountCents: split.discountCents, youPayCents: sponsored ? 0 : split.payableCents } : null,
    history: history.map((h) => ({
      ref: h.ref, at: h.createdAt, outlet: h.location.name, coffee: h.productName, priceCents: h.priceCents,
      youPaidCents: h.payer === "STUDENT" ? h.payableCents : 0,
    })),
  };
}

/**
 * Assigns the student a coupon from their university's pool (if they don't hold one) and
 * issues a fresh 60-second QR token for it. Earlier tokens for the coupon stop working.
 * The coupon code itself never leaves the server.
 */
export async function issueQr(user: CurrentUser) {
  const s = await studentOf(user);
  await limit("coffee:qr", user.id, 20, 60);
  const partner = await coffeePartner();
  if (!partner) throw new ApiError(404, "NO_PROGRAMME", "Coffee Redeem isn’t available yet");
  const token = TOKEN_PREFIX + randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + QR_TTL_SECONDS * 1000);

  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${s.id} FOR UPDATE`; // one assignment at a time per student
    const e = eligibility(await usedCounts(tx, s.id));
    if (!e.ok) throw new ApiError(409, "LIMIT", e.message);

    let coupon = await tx.coupon.findFirst({ where: { assignedToId: s.id, status: "ASSIGNED", merchantId: partner.id }, select: { id: true, expiresAt: true } });
    if (coupon?.expiresAt && coupon.expiresAt <= new Date()) {
      await tx.coupon.update({ where: { id: coupon.id }, data: { status: "EXPIRED" } });
      coupon = null;
    }
    if (!coupon) {
      const [row] = await tx.$queryRaw<{ id: string }[]>`
        UPDATE "Coupon" SET "status" = 'ASSIGNED', "assignedToId" = ${s.id}, "assignedAt" = (now() AT TIME ZONE 'UTC'), "updatedAt" = (now() AT TIME ZONE 'UTC')
        WHERE id = (
          SELECT id FROM "Coupon"
          WHERE "merchantId" = ${partner.id} AND "institutionId" = ${s.institutionId} AND "status" = 'AVAILABLE'
            AND ("expiresAt" IS NULL OR "expiresAt" > (now() AT TIME ZONE 'UTC'))
          ORDER BY "expiresAt" ASC NULLS LAST, "createdAt" ASC
          LIMIT 1 FOR UPDATE SKIP LOCKED)
        RETURNING id`;
      if (!row) throw new ApiError(409, "NO_COUPONS", "No coffee coupons are available for your university right now. Please check back soon");
      coupon = { id: row.id, expiresAt: null };
    }
    await tx.couponQrToken.updateMany({ where: { couponId: coupon.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { expiresAt: new Date() } });
    await tx.couponQrToken.create({ data: { couponId: coupon.id, tokenHash: hashToken(token), expiresAt } });
  });
  return { token, expiresAt: expiresAt.toISOString(), ttlSeconds: QR_TTL_SECONDS };
}

// ───────────── Till side ─────────────

const FAIL: Record<string, [number, string]> = {
  UNKNOWN: [404, "This isn’t a valid coffee QR code"],
  EXPIRED: [410, "This QR code has expired. Ask the student to show the new code on their screen"],
  USED: [409, "This coffee has already been redeemed"],
  COUPON_EXPIRED: [410, "This coupon has expired. Ask the student to refresh Coffee Redeem"],
  NOT_ASSIGNED: [409, "This coupon can’t be redeemed (it’s no longer held by this student)"],
  PASS_INACTIVE: [403, "The student’s pass isn’t active"],
  WRONG_UNIVERSITY: [403, "This coupon belongs to a different university"],
  NO_PRICE: [409, "No coffee price is set. A café admin must add one under Prices"],
};
const fail = (code: keyof typeof FAIL, extra?: string): never => { const [s, m] = FAIL[code]; throw new ApiError(s, code, extra ?? m); };

interface TokenCheck { tokenId: string; couponId: string }

/** Loads and checks a token + coupon + student. Used by scan (no lock) and redeem (inside the lock). */
async function check(tx: Tx | typeof db, merchantId: string, staffId: string, raw: string, mode: "scan" | "redeem") {
  if (!raw.startsWith(TOKEN_PREFIX) || raw.length > 100) fail("UNKNOWN");
  const t = await tx.couponQrToken.findUnique({
    where: { tokenHash: hashToken(raw) },
    select: {
      id: true, expiresAt: true, usedAt: true, scannedAt: true, scannedById: true,
      coupon: {
        select: {
          id: true, merchantId: true, institutionId: true, status: true, expiresAt: true, productId: true, discountBps: true,
          assignedTo: { select: { id: true, institutionId: true, verificationStatus: true, validUntil: true, passState: true, user: { select: { name: true } }, institution: { select: { name: true, shortName: true } } } },
        },
      },
    },
  });
  if (!t || t.coupon.merchantId !== merchantId) return fail("UNKNOWN");
  const c = t.coupon;
  if (t.usedAt || c.status === "USED") return fail("USED");
  const now = Date.now();
  const live = t.expiresAt.getTime() > now;
  const graced = mode === "redeem" && t.scannedById === staffId && !!t.scannedAt && t.scannedAt.getTime() > now - CONFIRM_GRACE_SECONDS * 1000;
  if (!live && !graced) fail("EXPIRED");
  if (c.status !== "ASSIGNED" || !c.assignedTo) fail("NOT_ASSIGNED");
  if (c.expiresAt && c.expiresAt.getTime() <= now) fail("COUPON_EXPIRED");
  const st = c.assignedTo!;
  if (st.verificationStatus !== "VERIFIED" || st.passState === "FROZEN" || (st.validUntil && st.validUntil.getTime() < now)) fail("PASS_INACTIVE");
  if (st.institutionId !== c.institutionId) fail("WRONG_UNIVERSITY");
  const e = eligibility(await usedCounts(tx, st.id));
  if (!e.ok) throw new ApiError(409, "LIMIT", e.message.replace(/^You’ve/, "The student has").replace("Next one", "Their next one"));
  const product = await priceFor(tx, merchantId, c.productId);
  if (!product) fail("NO_PRICE");
  const split = splitPrice(product!.priceCents, c.discountBps);
  const sponsored = await isSponsor(tx, merchantId, c.institutionId);
  return { t, c, st, product: product!, split, sponsored, check: { tokenId: t.id, couponId: c.id } as TokenCheck };
}

async function location(merchantId: string, locationId: string, pos: Position | undefined) {
  const l = await db.merchantLocation.findFirst({ where: { id: locationId, merchantId, inProgramme: true }, select: { id: true, name: true, lat: true, lng: true, radiusM: true } });
  if (!l) throw new ApiError(400, "BAD_LOCATION", "Choose your outlet");
  return { ...l, ...checkAtOutlet(l, pos) };
}

const preview = (r: Awaited<ReturnType<typeof check>>) => ({
  student: { firstName: r.st.user.name.split(/\s+/)[0], institution: r.st.institution.name },
  coffee: r.product.name,
  priceCents: r.split.priceCents,
  discountBps: r.c.discountBps,
  discountCents: r.split.discountCents,
  payableCents: r.split.payableCents,
  payer: r.sponsored ? ("INSTITUTION" as const) : ("STUDENT" as const),
  studentPaysCents: r.sponsored ? 0 : r.split.payableCents,
});

/** Step 1 at the till: check the QR and show what will happen. Marks the token as scanned by this staff member. */
export async function scan(v: { user: CurrentUser; merchantId: string }, raw: string, locationId: string, pos?: Position) {
  await limit("coffee:scan", v.user.id, 120, 60);
  await location(v.merchantId, locationId, pos);
  const r = await check(db, v.merchantId, v.user.id, raw.trim(), "scan");
  await db.couponQrToken.update({ where: { id: r.t.id }, data: { scannedAt: new Date(), scannedById: v.user.id } });
  return { ...preview(r), confirmBy: new Date(Date.now() + CONFIRM_GRACE_SECONDS * 1000).toISOString() };
}

/**
 * Step 2: redeem. One transaction: locks the token, coupon and student rows, re-checks
 * everything, records the price split and marks the coupon USED. A retry with the same
 * idempotency key returns the same redemption; a second till racing for the same coupon fails.
 */
export async function redeem(v: { user: CurrentUser; merchantId: string }, raw: string, locationId: string, idempotencyKey: string, pos?: Position) {
  await limit("coffee:redeem", v.user.id, 60, 60);
  const existing0 = await db.coffeeRedemption.findUnique({ where: { idempotencyKey }, include: { location: { select: { name: true } } } });
  if (existing0 && existing0.staffId === v.user.id) return { redemption: present(existing0), replay: true };
  const loc = await location(v.merchantId, locationId, pos);
  const existing = await db.coffeeRedemption.findUnique({ where: { idempotencyKey }, include: { location: { select: { name: true } } } });
  if (existing) {
    if (existing.staffId !== v.user.id) throw new ApiError(409, "IDEMPOTENCY_CONFLICT", "That request id was already used");
    return { redemption: present(existing), replay: true };
  }
  const h = hashToken(raw.trim());
  try {
    const r = await db.$transaction(async (tx) => {
      const [tok] = await tx.$queryRaw<{ id: string; couponId: string }[]>`SELECT id, "couponId" FROM "CouponQrToken" WHERE "tokenHash" = ${h} FOR UPDATE`;
      if (!tok) fail("UNKNOWN");
      await tx.$queryRaw`SELECT id FROM "Coupon" WHERE id = ${tok.couponId} FOR UPDATE`;
      const pre = await tx.coupon.findUnique({ where: { id: tok.couponId }, select: { assignedToId: true } });
      if (pre?.assignedToId) await tx.$queryRaw`SELECT id FROM "StudentProfile" WHERE id = ${pre.assignedToId} FOR UPDATE`;
      const c = await check(tx, v.merchantId, v.user.id, raw.trim(), "redeem");
      const now = new Date();
      const red = await tx.coffeeRedemption.create({
        data: {
          ref: `CF-${humanCode(6)}`, idempotencyKey, couponId: c.c.id, merchantId: v.merchantId, institutionId: c.c.institutionId,
          studentId: c.st.id, locationId: loc.id, staffId: v.user.id, staffName: v.user.name, productName: c.product.name,
          priceCents: c.split.priceCents, discountBps: c.c.discountBps, discountCents: c.split.discountCents, payableCents: c.split.payableCents,
          payer: c.sponsored ? "INSTITUTION" : "STUDENT", day: colomboDay(now),
          ...(pos && { scanLat: pos.lat, scanLng: pos.lng, scanAccuracyM: pos.accuracy != null ? Math.round(pos.accuracy) : null }),
          scanDistanceM: loc.distanceM ?? (pos && loc.lat != null && loc.lng != null ? Math.round(distanceM(loc.lat, loc.lng, pos.lat, pos.lng)) : null),
        },
        include: { location: { select: { name: true } } },
      });
      await tx.coupon.update({ where: { id: c.c.id }, data: { status: "USED" } });
      await tx.couponQrToken.update({ where: { id: c.t.id }, data: { usedAt: now } });
      await tx.couponQrToken.updateMany({ where: { couponId: c.c.id, usedAt: null, expiresAt: { gt: now } }, data: { expiresAt: now } });
      return { red, student: preview(c).student };
    });
    return { redemption: { ...present(r.red), student: r.student }, replay: false };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const again = await db.coffeeRedemption.findUnique({ where: { idempotencyKey }, include: { location: { select: { name: true } } } });
      if (again && again.staffId === v.user.id) return { redemption: present(again), replay: true };
      fail("USED");
    }
    throw e;
  }
}

export function present(r: { ref: string; createdAt: Date; productName: string; priceCents: number; discountCents: number; discountBps: number; payableCents: number; payer: "INSTITUTION" | "STUDENT"; location: { name: string } }) {
  return {
    ref: r.ref, at: r.createdAt, outlet: r.location.name, coffee: r.productName, priceCents: r.priceCents,
    discountBps: r.discountBps, discountCents: r.discountCents, payableCents: r.payableCents, payer: r.payer,
    studentPaysCents: r.payer === "STUDENT" ? r.payableCents : 0,
  };
}
