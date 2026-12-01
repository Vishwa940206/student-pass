import { z } from "zod";
import { db } from "@/lib/db";
import { body, handler, json } from "@/lib/api";
import { clientIp, limit } from "@/lib/rate-limit";

const Input = z.object({
  email: z.email("Enter a valid email address").trim().toLowerCase(),
  institution: z.string().trim().max(120).optional(),
  website: z.string().max(0, "Bot detected").optional().default(""), // honeypot
});

/** Join the launch waitlist. Joining twice is fine (and doesn't reveal whether an email is already on it). */
export const POST = handler(async (req) => {
  await limit("waitlist:ip", clientIp(req), 10, 60 * 60);
  const { email, institution } = await body(req, Input);
  await db.waitlistEntry.upsert({
    where: { email },
    update: institution ? { institution } : {},
    create: { email, institution: institution || null },
  });
  return json({ ok: true }, 201);
});
