import { db } from "@/lib/db";
import { handler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";

/** Waitlist (platform admin). ?format=csv downloads everything. */
export const GET = handler(async (req) => {
  await requireUser("ADMIN");
  const rows = await db.waitlistEntry.findMany({ orderBy: { createdAt: "desc" } });
  if (new URL(req.url).searchParams.get("format") === "csv") {
    // Quote every cell; prefix cells starting with = + - @ so spreadsheets don't run them as formulas.
    const esc = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const csv = ["email,institution,joined", ...rows.map((r) => [esc(r.email), esc(r.institution ?? ""), r.createdAt.toISOString()].join(","))].join("\n");
    return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="student-pass-waitlist.csv"', "cache-control": "no-store" } });
  }
  return json({ count: rows.length, recent: rows.slice(0, 20) });
});
