import { handler } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { issueQr } from "@/lib/coffee/service";

/** Student: a fresh 60-second QR token (assigns a coupon from the university's pool if needed). */
export const POST = handler(async () => {
  const r = await issueQr(await requireUser("STUDENT"));
  return new Response(JSON.stringify(r), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
});
