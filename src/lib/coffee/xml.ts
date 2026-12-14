import { XMLParser, XMLValidator } from "fast-xml-parser";

/**
 * Coupon XML from the partner. Accepts the common shapes, e.g.
 *
 *   <coupons university="Inspire College">
 *     <coupon><code>BRS-7Q2K-91XA</code><category>Standard coffee</category><discount>25</discount><expiry>2027-06-30</expiry></coupon>
 *     <coupon code="BRS-..." university="IC" />
 *   </coupons>
 *
 * Element / attribute names are matched case-insensitively: code|couponCode|voucher|voucherCode,
 * university|institution|campus, category|product|coffee, discount|discountPercent, expiry|expiresAt|expiryDate.
 * Values on a parent element (e.g. <university name="…"> wrapping coupons) apply to the coupons inside.
 * DOCTYPE/ENTITY declarations are refused (no entity expansion).
 */

export interface CouponEntry { code: string; university?: string; category?: string; discountBps?: number; expiresAt?: Date; index: number }
export interface ParseResult { entries: CouponEntry[]; invalid: { index: number; code?: string; reason: string }[]; error?: string }

export const MAX_XML_BYTES = 4 * 1024 * 1024;
export const MAX_COUPONS = 50_000;
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9\-_.]{3,63}$/;

const KEYS = {
  code: ["code", "couponcode", "coupon_code", "voucher", "vouchercode", "voucher_code"],
  university: ["university", "institution", "campus", "universityname", "university_name"],
  category: ["category", "product", "coffee", "coffeecategory", "coffee_category"],
  discount: ["discount", "discountpercent", "discount_percent", "discountpercentage"],
  expiry: ["expiry", "expiresat", "expires_at", "expirydate", "expiry_date", "validuntil", "valid_until"],
};
const COUPON_TAGS = ["coupon", "voucher", "code", "couponcode", "item", "row", "record"];

export const normaliseCode = (c: string) => c.trim().toUpperCase();

function scalar(v: unknown): string | undefined {
  if (v == null) return undefined;
  if (typeof v === "string" || typeof v === "number") return String(v).trim() || undefined;
  if (typeof v === "object" && "#text" in (v as Record<string, unknown>)) return scalar((v as Record<string, unknown>)["#text"]);
  if (typeof v === "object") { const o = v as Record<string, unknown>; return scalar(o["@_name"] ?? o["name"] ?? o["@_value"]); }
  return undefined;
}
function pick(o: Record<string, unknown>, names: string[]): string | undefined {
  for (const [k, v] of Object.entries(o)) {
    const key = k.replace(/^@_/, "").toLowerCase();
    if (names.includes(key)) { const s = scalar(Array.isArray(v) ? v[0] : v); if (s) return s; }
  }
  return undefined;
}

function parseDiscount(s: string | undefined): number | undefined | null {
  if (!s) return undefined;
  const n = Number(s.replace("%", "").trim());
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 100); // percent → basis points
}
function parseExpiry(s: string | undefined): Date | undefined | null {
  if (!s) return undefined;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/) ?? s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [y, mo, d] = m[1].length === 4 ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
  const dt = new Date(`${y}-${mo}-${d}T23:59:59+05:30`); // end of that day in Colombo
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function parseCouponXml(xml: string): ParseResult {
  const out: ParseResult = { entries: [], invalid: [] };
  if (Buffer.byteLength(xml, "utf8") > MAX_XML_BYTES) return { ...out, error: "The file is larger than 4 MB. Split it into smaller files." };
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) return { ...out, error: "XML with DOCTYPE or ENTITY declarations isn’t accepted." };
  let doc: unknown;
  try {
    const p = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", parseTagValue: false, parseAttributeValue: false, processEntities: true, htmlEntities: false, trimValues: true });
    const valid = XMLValidator.validate(xml);
    if (valid !== true) return { ...out, error: `This isn’t valid XML (line ${valid.err.line}: ${valid.err.msg})` };
    doc = p.parse(xml);
  } catch (e) {
    return { ...out, error: `This isn’t valid XML: ${(e as Error).message}` };
  }

  let index = 0;
  const visit = (node: unknown, tag: string, inherited: { university?: string; category?: string; discount?: string; expiry?: string }) => {
    if (out.entries.length + out.invalid.length > MAX_COUPONS) return;
    if (Array.isArray(node)) { node.forEach((n) => visit(n, tag, inherited)); return; }
    const isCouponTag = COUPON_TAGS.includes(tag.toLowerCase());
    if (node == null || typeof node !== "object") {
      // <code>ABC</code> directly under a container = a bare code.
      if (isCouponTag && typeof node === "string" && tag.toLowerCase() !== "item") add({ code: node }, inherited);
      return;
    }
    const o = node as Record<string, unknown>;
    const here = {
      university: pick(o, KEYS.university) ?? inherited.university,
      category: pick(o, KEYS.category) ?? inherited.category,
      discount: pick(o, KEYS.discount) ?? inherited.discount,
      expiry: pick(o, KEYS.expiry) ?? inherited.expiry,
    };
    // Parent elements like <university name="IC"> carry their name in an attribute.
    if (!pick(o, KEYS.university) && KEYS.university.includes(tag.toLowerCase())) here.university = scalar(o) ?? inherited.university;
    const code = pick(o, KEYS.code);
    if (isCouponTag && code && !KEYS.code.includes(tag.toLowerCase())) { add({ code }, here); return; }
    if (isCouponTag && KEYS.code.includes(tag.toLowerCase()) && "#text" in o) { add({ code: scalar(o["#text"]) ?? "" }, here); return; }
    for (const [k, v] of Object.entries(o)) {
      if (k.startsWith("@_") || k === "#text" || k === "?xml") continue;
      if (KEYS.university.includes(k.toLowerCase()) && typeof v !== "object") continue; // a value, not a container
      visit(v, k, here);
    }
  };
  const add = (c: { code: string }, h: { university?: string; category?: string; discount?: string; expiry?: string }) => {
    const i = ++index;
    const code = (c.code ?? "").trim();
    if (!CODE_RE.test(code)) return out.invalid.push({ index: i, code: code || undefined, reason: code ? "Code must be 4–64 letters, digits, - _ or ." : "Missing code" });
    const discountBps = parseDiscount(h.discount);
    if (discountBps === null) return out.invalid.push({ index: i, code, reason: `Discount “${h.discount}” must be a percentage between 0 and 100` });
    const expiresAt = parseExpiry(h.expiry);
    if (expiresAt === null) return out.invalid.push({ index: i, code, reason: `Expiry “${h.expiry}” must be YYYY-MM-DD or DD/MM/YYYY` });
    out.entries.push({ code, university: h.university, category: h.category, discountBps, expiresAt, index: i });
  };
  visit(doc, "", {});
  if (out.entries.length + out.invalid.length > MAX_COUPONS) return { entries: [], invalid: [], error: `More than ${MAX_COUPONS.toLocaleString()} coupons in one file. Split it into smaller files.` };
  if (!out.entries.length && !out.invalid.length) return { ...out, error: "No coupons found. Each coupon needs a <code> (or a code attribute)." };
  return out;
}
