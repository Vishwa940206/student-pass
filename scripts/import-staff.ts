/*
 * Bulk-create institution staff accounts with one-time passwords.
 *
 *   pnpm exec tsx scripts/import-staff.ts --institution ic --input staff.json --out ~/Documents/logins.csv [--dry-run]
 *
 * staff.json: [{ "name": "Ruwan Fernando", "email": "ruwan@example.lk", "role": "LECTURER" }, ...]
 * role: ADMIN | LECTURER | COUNSELLOR | HR
 *
 * Existing emails are skipped (never changed). The output CSV holds the one-time passwords:
 * keep it off the repo, send each person theirs privately, then delete it.
 * Uses DATABASE_URL from .env (production on a developer machine — check before running).
 */
import "dotenv/config";
import { readFileSync, writeFileSync, chmodSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/client";
import { generateTempPassword, hashPassword } from "../src/lib/auth/password";

const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const slug = arg("institution"), input = arg("input"), out = arg("out");
const dry = process.argv.includes("--dry-run");
if (!slug || !input || (!out && !dry)) {
  console.error("Usage: tsx scripts/import-staff.ts --institution <slug> --input <staff.json> --out <logins.csv> [--dry-run]");
  process.exit(1);
}

const Row = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().trim().toLowerCase(),
  role: z.enum(["ADMIN", "LECTURER", "COUNSELLOR", "HR"]),
});
const rows = z.array(Row).parse(JSON.parse(readFileSync(input, "utf8")));
const dupes = rows.map((r) => r.email).filter((e, i, a) => a.indexOf(e) !== i);
if (dupes.length) throw new Error(`Duplicate emails in input: ${[...new Set(dupes)].join(", ")}`);

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  const inst = await db.institution.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (!inst) throw new Error(`No institution with slug "${slug}"`);
  const host = new URL(process.env.DATABASE_URL!.replace(/^postgres(ql)?:/, "http:")).hostname;
  console.log(`${dry ? "DRY RUN · " : ""}${inst.name} · database ${host} · ${rows.length} people`);

  const existing = new Map((await db.user.findMany({ where: { email: { in: rows.map((r) => r.email) } }, select: { email: true, role: true } })).map((u) => [u.email, u.role]));
  const created: { name: string; email: string; role: string; password: string }[] = [];
  for (const r of rows) {
    if (existing.has(r.email)) { console.log(`  skip  ${r.email} (already has a ${existing.get(r.email)} account)`); continue; }
    if (dry) { console.log(`  would create  ${r.role.padEnd(10)} ${r.name}`); continue; }
    const password = generateTempPassword();
    await db.user.create({
      data: {
        email: r.email, name: r.name, passwordHash: await hashPassword(password), role: "INSTITUTION_STAFF",
        institutionStaff: { create: { institutionId: inst.id, staffRole: r.role } },
      },
    });
    created.push({ ...r, password });
    console.log(`  created  ${r.role.padEnd(10)} ${r.name}`);
  }

  if (!dry && created.length) {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const csv = [
      `# ${inst.name} staff logins, created ${new Date().toISOString().slice(0, 10)}. One-time passwords: send each person theirs privately, then DELETE this file.`,
      "name,role,login email,one-time password,sign in at",
      ...created.map((c) => [esc(c.name), c.role, c.email, c.password, "https://student-pass-vert.vercel.app/login"].join(",")),
    ].join("\n");
    writeFileSync(out!, csv + "\n", { mode: 0o600 });
    chmodSync(out!, 0o600);
    console.log(`Wrote ${created.length} logins to ${out} (readable only by you).`);
  }
  console.log(`Done: ${created.length} created, ${rows.length - created.length - (dry ? rows.filter((r) => !existing.has(r.email)).length : 0)} skipped.`);
}

main().finally(() => db.$disconnect());
