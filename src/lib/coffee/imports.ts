import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { encrypt, encryptionConfigured } from "@/lib/crypto";
import type { CoffeeViewer } from "./access";
import { DEFAULT_DISCOUNT_BPS } from "./calc";
import { normaliseCode, parseCouponXml } from "./xml";

export const codeHash = (merchantId: string, code: string) => createHash("sha256").update(`${merchantId}:${normaliseCode(code)}`).digest("base64url");

interface Ready { code: string; hash: string; institutionId: string; productId: string | null; discountBps: number; expiresAt: Date | null }
export interface Issue { index: number; code?: string; reason: string }

/** Parses and checks a file without saving anything. */
export async function analyse(v: CoffeeViewer, xml: string, defaultInstitutionId?: string | null) {
  const parsed = parseCouponXml(xml);
  if (parsed.error) throw new ApiError(400, "BAD_XML", parsed.error);
  const [insts, products] = await Promise.all([
    db.institution.findMany({ select: { id: true, name: true, shortName: true } }),
    db.coffeeProduct.findMany({ where: { merchantId: v.merchantId, active: true }, select: { id: true, name: true } }),
  ]);
  const byKey = new Map<string, { id: string; name: string }>();
  for (const i of insts) for (const k of [i.id, i.name, i.shortName]) byKey.set(k.trim().toLowerCase(), { id: i.id, name: i.name });
  const fallback = defaultInstitutionId ? insts.find((i) => i.id === defaultInstitutionId) : undefined;
  if (defaultInstitutionId && !fallback) throw new ApiError(400, "UNKNOWN_INSTITUTION", "Choose a university from the list");
  const prod = new Map(products.map((p) => [p.name.trim().toLowerCase(), p.id]));

  const invalid: Issue[] = [...parsed.invalid];
  const duplicates: Issue[] = [];
  const ready: Ready[] = [];
  const seen = new Set<string>();
  const now = Date.now();
  for (const e of parsed.entries) {
    const inst = e.university ? byKey.get(e.university.trim().toLowerCase()) : fallback;
    if (!inst) { invalid.push({ index: e.index, code: e.code, reason: e.university ? `Unknown university “${e.university}”` : "No university (set one in the file or choose a default)" }); continue; }
    let productId: string | null = null;
    if (e.category) {
      productId = prod.get(e.category.trim().toLowerCase()) ?? null;
      if (!productId) { invalid.push({ index: e.index, code: e.code, reason: `Unknown coffee category “${e.category}” (add it under Prices first)` }); continue; }
    }
    if (e.expiresAt && e.expiresAt.getTime() <= now) { invalid.push({ index: e.index, code: e.code, reason: "Already expired" }); continue; }
    const hash = codeHash(v.merchantId, e.code);
    if (seen.has(hash)) { duplicates.push({ index: e.index, code: e.code, reason: "Appears more than once in this file" }); continue; }
    seen.add(hash);
    ready.push({ code: e.code, hash, institutionId: inst.id, productId, discountBps: e.discountBps ?? DEFAULT_DISCOUNT_BPS, expiresAt: e.expiresAt ?? null });
  }
  // Already uploaded before?
  const existing = new Set<string>();
  for (let i = 0; i < ready.length; i += 5000) {
    const rows = await db.coupon.findMany({ where: { merchantId: v.merchantId, codeHash: { in: ready.slice(i, i + 5000).map((r) => r.hash) } }, select: { codeHash: true } });
    rows.forEach((r) => existing.add(r.codeHash));
  }
  const valid = ready.filter((r) => {
    if (!existing.has(r.hash)) return true;
    duplicates.push({ index: parsed.entries.find((e) => codeHash(v.merchantId, e.code) === r.hash)?.index ?? 0, code: r.code, reason: "Already uploaded" });
    return false;
  });
  const allocation = new Map<string, number>();
  valid.forEach((r) => allocation.set(r.institutionId, (allocation.get(r.institutionId) ?? 0) + 1));
  const name = (id: string) => insts.find((i) => i.id === id)?.name ?? "";
  const mask = (i: Issue) => ({ ...i, code: i.code ? (i.code.length > 4 ? `…${i.code.slice(-4)}` : i.code) : undefined });
  return {
    valid,
    summary: {
      total: parsed.entries.length + parsed.invalid.length,
      valid: valid.length,
      duplicates: duplicates.length,
      invalid: invalid.length,
      byInstitution: [...allocation].map(([institutionId, count]) => ({ institutionId, name: name(institutionId), count })).sort((a, b) => b.count - a.count),
      issues: [...invalid, ...duplicates].sort((a, b) => a.index - b.index).slice(0, 200).map(mask),
    },
  };
}

/** Imports the valid coupons in one transaction (nothing is saved if anything fails). */
export async function importCoupons(v: CoffeeViewer, xml: string, fileName: string, defaultInstitutionId?: string | null) {
  if (!encryptionConfigured()) throw new ApiError(503, "NO_ENCRYPTION_KEY", "Coupon storage isn’t configured: SETTINGS_ENCRYPTION_KEY must be set on the server");
  const { valid, summary } = await analyse(v, xml, defaultInstitutionId);
  if (!valid.length) throw new ApiError(400, "NOTHING_TO_IMPORT", "No new valid coupons in this file");
  const rows = valid.map((r) => ({ hash: r.hash, enc: encrypt(r.code), last4: r.code.slice(-4).toUpperCase(), r }));
  return db.$transaction(async (tx) => {
    const imp = await tx.couponImport.create({
      data: { merchantId: v.merchantId, fileName, uploadedById: v.user.id, uploadedByName: v.user.name, total: summary.total, imported: 0, duplicates: summary.duplicates, invalid: summary.invalid, byInstitution: summary.byInstitution },
    });
    let imported = 0;
    for (let i = 0; i < rows.length; i += 2000) {
      const { count } = await tx.coupon.createMany({
        skipDuplicates: true, // a code uploaded by someone else a moment ago
        data: rows.slice(i, i + 2000).map(({ hash, enc, last4, r }) => ({
          merchantId: v.merchantId, institutionId: r.institutionId, importId: imp.id, codeHash: hash, codeEnc: enc, codeLast4: last4,
          productId: r.productId, discountBps: r.discountBps, expiresAt: r.expiresAt,
        })),
      });
      imported += count;
    }
    const done = await tx.couponImport.update({ where: { id: imp.id }, data: { imported, duplicates: summary.duplicates + (rows.length - imported) } });
    await tx.coffeeAudit.create({ data: { merchantId: v.merchantId, actorId: v.user.id, actorName: v.user.name, action: "coupons.import", entityId: imp.id, detail: { fileName, total: summary.total, imported, duplicates: done.duplicates, invalid: summary.invalid } } });
    return { import: done, summary: { ...summary, valid: imported } };
  }, { timeout: 120_000, maxWait: 10_000 });
}
