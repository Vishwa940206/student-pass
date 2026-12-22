import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { createMerchantStaff } from "@/lib/merchants";
import { DISTRICTS } from "@/lib/os/labels";
import { audit, type CoffeeViewer } from "./access";

export const OutletInput = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,6}$/, "Code must be 2–6 letters or digits"),
  district: z.enum(DISTRICTS as unknown as [string, ...string[]]),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  radiusM: z.number().int().min(30).max(2000).optional(),
}).refine((o) => (o.lat == null) === (o.lng == null), { message: "Give both latitude and longitude, or neither", path: ["lat"] });
export const StaffInput = z.object({ name: z.string().trim().min(2).max(80), email: z.email().trim().toLowerCase(), role: z.enum(["ADMIN", "STAFF"]).default("STAFF") });

export async function team(v: CoffeeViewer) {
  const [m, staff] = await Promise.all([
    db.merchant.findUnique({ where: { id: v.merchantId }, select: { name: true, locations: { orderBy: { name: "asc" }, select: { id: true, name: true, code: true, district: true, inProgramme: true, lat: true, lng: true, radiusM: true, _count: { select: { coffeeRedemptions: true } } } } } }),
    db.merchantStaff.findMany({ where: { merchantId: v.merchantId }, select: { merchantRole: true, user: { select: { id: true, name: true, email: true, createdAt: true } } }, orderBy: { user: { name: "asc" } } }),
  ]);
  return {
    name: m?.name,
    outlets: (m?.locations ?? []).map(({ _count, ...l }) => ({ ...l, redemptions: _count.coffeeRedemptions })),
    staff: staff.map((s) => ({ ...s.user, role: s.merchantRole })),
    me: v.user.id,
  };
}

export async function addOutlet(v: CoffeeViewer, i: z.infer<typeof OutletInput>) {
  if (await db.merchantLocation.findUnique({ where: { merchantId_code: { merchantId: v.merchantId, code: i.code } } })) throw new ApiError(409, "CODE_TAKEN", `Outlet code ${i.code} is already used`);
  const l = await db.merchantLocation.create({ data: { merchantId: v.merchantId, ...i } });
  await audit(v, "outlet.add", l.id, { name: l.name, code: l.code, district: l.district });
  return l;
}

export async function updateOutlet(v: CoffeeViewer, id: string, i: { name?: string; district?: string; inProgramme?: boolean; lat?: number | null; lng?: number | null; radiusM?: number }) {
  const l = await db.merchantLocation.findFirst({ where: { id, merchantId: v.merchantId } });
  if (!l) throw new ApiError(404, "NOT_FOUND", "Outlet not found");
  const u = await db.merchantLocation.update({ where: { id }, data: i });
  await audit(v, "outlet.update", id, { before: { name: l.name, district: l.district, open: l.inProgramme }, after: { name: u.name, district: u.district, open: u.inProgramme }, ...((i.lat !== undefined || i.radiusM !== undefined) && { position: { before: [l.lat, l.lng, l.radiusM], after: [u.lat, u.lng, u.radiusM] } }) });
  return u;
}

export async function addStaff(v: CoffeeViewer, i: z.infer<typeof StaffInput>) {
  const r = await createMerchantStaff(v.merchantId, i.name, i.email, i.role);
  await audit(v, "team.add", null, { email: i.email, role: i.role });
  return r;
}

async function guardLastAdmin(merchantId: string, userId: string) {
  const admins = await db.merchantStaff.count({ where: { merchantId, merchantRole: "ADMIN", userId: { not: userId } } });
  if (!admins) throw new ApiError(400, "LAST_ADMIN", "There must be at least one admin");
}

export async function setRole(v: CoffeeViewer, userId: string, role: "ADMIN" | "STAFF") {
  const s = await db.merchantStaff.findFirst({ where: { userId, merchantId: v.merchantId }, include: { user: { select: { email: true } } } });
  if (!s) throw new ApiError(404, "NOT_FOUND", "Login not found");
  if (role === "STAFF") await guardLastAdmin(v.merchantId, userId);
  await db.merchantStaff.update({ where: { userId }, data: { merchantRole: role } });
  await audit(v, "team.role", userId, { email: s.user.email, role });
}

/** Removes a login: it can no longer sign in to the café portal; its sessions end. Past redemptions keep the staff name. */
export async function removeStaff(v: CoffeeViewer, userId: string) {
  if (userId === v.user.id) throw new ApiError(400, "SELF", "You can’t remove your own login");
  const s = await db.merchantStaff.findFirst({ where: { userId, merchantId: v.merchantId }, include: { user: { select: { email: true } } } });
  if (!s) throw new ApiError(404, "NOT_FOUND", "Login not found");
  if (s.merchantRole === "ADMIN") await guardLastAdmin(v.merchantId, userId);
  await db.$transaction([
    db.merchantStaff.delete({ where: { userId } }),
    db.session.deleteMany({ where: { userId } }),
    db.user.update({ where: { id: userId }, data: { passwordHash: "!removed" } }),
  ]);
  await audit(v, "team.remove", userId, { email: s.user.email });
}
