import "server-only";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";

/**
 * Who can see coffee programme data, and for which universities.
 *   partner-admin   the café's admins: every university, uploads, prices, confirm payments
 *   partner-staff   the café's till staff: scan and redeem only
 *   institution     a university's admin (Institution OS admin): their own university only
 *   platform        Student Pass admins: everything
 */
export type CoffeeViewer =
  | { kind: "partner-admin" | "partner-staff"; user: CurrentUser; merchantId: string; institutionId?: undefined }
  | { kind: "institution"; user: CurrentUser; merchantId: string; institutionId: string }
  | { kind: "platform"; user: CurrentUser; merchantId: string; institutionId?: undefined };

/** The café running the programme. */
export async function coffeePartner() {
  return db.merchant.findFirst({ where: { coffeePartner: true }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } });
}
async function partnerId() {
  const p = await coffeePartner();
  if (!p) throw new ApiError(404, "NO_PROGRAMME", "The coffee programme isn’t set up yet");
  return p.id;
}

async function viewer(): Promise<CoffeeViewer> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Sign in required");
  if (user.role === "ADMIN") return { kind: "platform", user, merchantId: await partnerId() };
  if (user.role === "MERCHANT_STAFF") {
    const s = await db.merchantStaff.findUnique({ where: { userId: user.id }, select: { merchantId: true, merchantRole: true, merchant: { select: { coffeePartner: true } } } });
    if (!s?.merchant.coffeePartner) throw new ApiError(403, "NOT_PARTNER", "This account isn’t part of the coffee programme");
    return { kind: s.merchantRole === "ADMIN" ? "partner-admin" : "partner-staff", user, merchantId: s.merchantId };
  }
  if (user.role === "INSTITUTION_STAFF") {
    const s = await db.institutionStaff.findUnique({ where: { userId: user.id }, select: { institutionId: true, staffRole: true } });
    if (!s || s.staffRole !== "ADMIN") throw new ApiError(403, "ROLE", "Only institution admins can see coffee settlements");
    return { kind: "institution", user, merchantId: await partnerId(), institutionId: s.institutionId };
  }
  throw new ApiError(403, "FORBIDDEN", "Not allowed");
}

/** Café till staff or café admins (scan and redeem). */
export async function requireTill() {
  const v = await viewer();
  if (v.kind !== "partner-admin" && v.kind !== "partner-staff") throw new ApiError(403, "FORBIDDEN", "Only café staff can redeem coffees");
  return v;
}
/** Café admins or platform admins (uploads, prices, all-university reports). */
export async function requirePartnerAdmin() {
  const v = await viewer();
  if (v.kind !== "partner-admin" && v.kind !== "platform") throw new ApiError(403, "FORBIDDEN", "Only the café’s admins can do this");
  return v;
}
/** Anyone who may see settlements: café admins, institution admins (own university), platform admins. */
export async function requireFinanceViewer() {
  const v = await viewer();
  if (v.kind === "partner-staff") throw new ApiError(403, "FORBIDDEN", "Only admins can see settlements");
  return v;
}
/** The university filter a viewer may use: institution admins are pinned to their own. */
export function scopeInstitution(v: CoffeeViewer, requested?: string | null): string | undefined {
  if (v.kind === "institution") return v.institutionId;
  return requested || undefined;
}

export async function audit(v: { user: CurrentUser; merchantId: string }, action: string, entityId: string | null, detail: Record<string, unknown> | null, institutionId?: string | null) {
  await db.coffeeAudit.create({
    data: { merchantId: v.merchantId, institutionId: institutionId ?? null, actorId: v.user.id, actorName: v.user.name, action, entityId, detail: (detail ?? undefined) as object | undefined },
  });
}
