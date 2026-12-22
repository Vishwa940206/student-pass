import { z } from "zod";
import { ApiError, body, handler, json } from "@/lib/api";
import { requireTill } from "@/lib/coffee/access";
import { Position } from "@/lib/coffee/geo";
import { redeem } from "@/lib/coffee/service";

/** Confirms a scanned coffee. Send an Idempotency-Key header so retries can't double-redeem. */
export const POST = handler(async (req) => {
  const v = await requireTill();
  const key = req.headers.get("idempotency-key");
  if (!key || key.length < 8 || key.length > 100) throw new ApiError(400, "IDEMPOTENCY_KEY", "Idempotency-Key header required");
  const { token, locationId, position } = await body(req, z.object({ token: z.string().min(1).max(200), locationId: z.string().min(1), position: Position.optional() }));
  const r = await redeem(v, token, locationId, key, position);
  return json(r, r.replay ? 200 : 201);
});
