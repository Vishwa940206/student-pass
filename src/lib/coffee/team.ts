import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { createMerchantStaff } from "@/lib/merchants";
import { encrypt, encryptionConfigured, tryDecrypt } from "@/lib/crypto";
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
    db.merchant.findUnique({ where: { id: v.merchantId }, select: { name: true, locations: { orderBy: { name: "asc" }, select: { id: true, name: true, code: true, district: true, inProgramme: true, lat: true, lng: true, radiusM: true, companyName: true, bankName: true, bankBranch: true, accountName: true, accountNumberEnc: true, accountLast4: true, _count: { select: { coffeeRedemptions: true } } } } } }),
    db.merchantStaff.findMany({ where: { merchantId: v.merchantId }, select: { merchantRole: true, user: { select: { id: true, name: true, email: true, createdAt: true } } }, orderBy: { user: { name: "asc" } } }),
  ]);
  return {
    name: m?.name,
    outlets: (m?.locations ?? []).map(({ _count, accountNumberEnc, ...l }) => ({ ...l, accountNumber: accountNumberEnc ? tryDecrypt(accountNumberEnc) : null, redemptions: _count.coffeeRedemptions })),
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

export const CompanyInput = z.object({
  companyName: z.string().trim().max(120).nullable(),
  bankName: z.string().trim().max(80).nullable(),
  bankBranch: z.string().trim().max(80).nullable(),
  accountName: z.string().trim().max(120).nullable(),
  // undefined = keep the saved number; null or "" = remove it
  accountNumber: z.string().trim().regex(/^[0-9][0-9 -]{3,28}[0-9]$/, "Account number: digits only (spaces or dashes allowed)").or(z.literal("")).nullable().optional(),
});

/** Saves the company running an outlet and its bank account. The number is stored encrypted; the log keeps only its last 4 digits. */
export async function updateOutletCompany(v: CoffeeViewer, id: string, i: z.infer<typeof CompanyInput>) {
  const l = await db.merchantLocation.findFirst({ where: { id, merchantId: v.merchantId } });
  if (!l) throw new ApiError(404, "NOT_FOUND", "Outlet not found");
  const blank = (s: string | null) => (s && s.length ? s : null);
  const data: Record<string, string | null> = { companyName: blank(i.companyName), bankName: blank(i.bankName), bankBranch: blank(i.bankBranch), accountName: blank(i.accountName) };
  if (i.accountNumber !== undefined) {
    const n = (i.accountNumber ?? "").replace(/[ -]/g, "");
    if (n) {
      if (!encryptionConfigured()) throw new ApiError(503, "NO_ENCRYPTION", "Bank account numbers can’t be saved until the server’s encryption key is set");
      data.accountNumberEnc = encrypt(n); data.accountLast4 = n.slice(-4);
    } else { data.accountNumberEnc = null; data.accountLast4 = null; }
  }
  await db.merchantLocation.update({ where: { id }, data });
  await audit(v, "outlet.company", id, {
    outlet: l.name,
    before: { company: l.companyName, bank: l.bankName, branch: l.bankBranch, accountName: l.accountName, account: l.accountLast4 ? `…${l.accountLast4}` : null },
    after: { company: data.companyName, bank: data.bankName, branch: data.bankBranch, accountName: data.accountName, account: i.accountNumber === undefined ? (l.accountLast4 ? `…${l.accountLast4}` : null) : data.accountLast4 ? `…${data.accountLast4}` : null },
  });
  return { ok: true };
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

/* ───────── Bulk outlets ───────── */

export const BulkRow = z.object({
  name: z.string(), code: z.string(), district: z.string(),
  companyName: z.string().optional(), bankName: z.string().optional(), bankBranch: z.string().optional(),
  accountName: z.string().optional(), accountNumber: z.string().optional(),
  lat: z.string().optional(), lng: z.string().optional(), radiusM: z.string().optional(),
});
export const BulkInput = z.object({ rows: z.array(BulkRow).min(1).max(500), dryRun: z.boolean().default(true) });

type Clean = {
  name: string; code: string; district: string; companyName: string | null; bankName: string | null; bankBranch: string | null;
  accountName: string | null; accountNumber: string | null; lat: number | null; lng: number | null; radiusM: number;
};

/**
 * Checks a sheet of outlets (row numbers count from 1 = first data row), then, unless dryRun,
 * adds them all in one transaction. Any problem means nothing is added.
 */
export async function bulkOutlets(v: CoffeeViewer, rows: z.infer<typeof BulkRow>[], dryRun: boolean) {
  const existing = new Set((await db.merchantLocation.findMany({ where: { merchantId: v.merchantId }, select: { code: true } })).map((l) => l.code));
  const districts = new Map((DISTRICTS as readonly string[]).map((d) => [d.toLowerCase(), d]));
  const seen = new Set<string>();
  const issues: { row: number; message: string }[] = [];
  const clean: Clean[] = [];
  const opt = (s?: string) => (s && s.trim() ? s.trim() : null);

  rows.forEach((r, i) => {
    const n = i + 1;
    const bad = (m: string) => issues.push({ row: n, message: m });
    const name = r.name.trim();
    const code = r.code.trim().toUpperCase();
    const district = districts.get(r.district.trim().toLowerCase());
    if (name.length < 2 || name.length > 80) bad("Outlet name must be 2–80 characters");
    if (!/^[A-Z0-9]{2,6}$/.test(code)) bad(`Code “${r.code}” must be 2–6 letters or digits`);
    else if (existing.has(code)) bad(`Code ${code} is already used by another outlet`);
    else if (seen.has(code)) bad(`Code ${code} appears twice in the file`);
    seen.add(code);
    if (!district) bad(`District “${r.district}” isn’t a Sri Lankan district`);
    const acct = (r.accountNumber ?? "").replace(/[ -]/g, "");
    if (acct && !/^\d{5,30}$/.test(acct)) bad("Account number must be digits only");
    if (acct && !encryptionConfigured()) bad("Account numbers can’t be saved until the server’s encryption key is set");
    const lat = opt(r.lat), lng = opt(r.lng);
    const la = lat == null ? null : Number(lat), ln = lng == null ? null : Number(lng);
    if ((lat == null) !== (lng == null)) bad("Give both latitude and longitude, or neither");
    else if (la != null && (!Number.isFinite(la) || la < -90 || la > 90 || !Number.isFinite(ln) || ln! < -180 || ln! > 180)) bad("Latitude/longitude aren’t valid numbers");
    const rad = opt(r.radiusM) == null ? 150 : Math.round(Number(r.radiusM));
    if (!(rad >= 30 && rad <= 2000)) bad("Range must be 30–2000 metres");
    for (const [k, max] of [["companyName", 120], ["bankName", 80], ["bankBranch", 80], ["accountName", 120]] as const) {
      if ((r[k] ?? "").trim().length > max) bad(`${k} is too long (max ${max})`);
    }
    clean.push({ name, code, district: district ?? "", companyName: opt(r.companyName), bankName: opt(r.bankName), bankBranch: opt(r.bankBranch), accountName: opt(r.accountName), accountNumber: acct || null, lat: la, lng: ln, radiusM: rad });
  });

  const summary = { total: rows.length, valid: issues.length ? rows.length - new Set(issues.map((x) => x.row)).size : rows.length, issues: issues.slice(0, 200), preview: clean.slice(0, 50).map((c) => ({ name: c.name, code: c.code, district: c.district, companyName: c.companyName, bank: [c.bankName, c.bankBranch].filter(Boolean).join(" · ") || null, account: c.accountNumber ? `…${c.accountNumber.slice(-4)}` : null, located: c.lat != null })) };
  if (dryRun || issues.length) return { ...summary, imported: 0 };

  await db.$transaction(async (tx) => {
    for (const c of clean) {
      const { accountNumber, ...rest } = c;
      await tx.merchantLocation.create({ data: { merchantId: v.merchantId, ...rest, ...(accountNumber && { accountNumberEnc: encrypt(accountNumber), accountLast4: accountNumber.slice(-4) }) } });
    }
  });
  await audit(v, "outlet.bulk", null, { count: clean.length, codes: clean.map((c) => c.code) });
  return { ...summary, imported: clean.length };
}
