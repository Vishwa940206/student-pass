import { z } from "zod";
import { body, handler, json } from "@/lib/api";
import { clientIp, limit } from "@/lib/rate-limit";
import { siteAnswer } from "@/lib/site-bot/bot";

const Input = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(1500) }))
    .min(1).max(20)
    .refine((m) => m[m.length - 1].role === "user", "The last message must be from the visitor")
    .refine((m) => m[m.length - 1].content.length <= 600, "Please keep your question under 600 characters"),
});

/** Public site assistant. Nothing is stored; the browser sends the recent conversation. */
export const POST = handler(async (req) => {
  await limit("sitechat:ip", clientIp(req), 40, 60 * 60);
  await limit("sitechat:all", "global", 5000, 24 * 60 * 60);
  const { messages } = await body(req, Input);
  // Keep the last few turns, starting with a visitor message (Claude needs a user turn first).
  const recent = messages.slice(-12);
  return json(await siteAnswer(recent.slice(recent.findIndex((m) => m.role === "user"))));
});
