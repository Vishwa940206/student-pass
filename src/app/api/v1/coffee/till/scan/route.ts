import { z } from "zod";
import { body, handler, json } from "@/lib/api";
import { requireTill } from "@/lib/coffee/access";
import { Position } from "@/lib/coffee/geo";
import { scan } from "@/lib/coffee/service";

export const POST = handler(async (req) => {
  const v = await requireTill();
  const { token, locationId, position } = await body(req, z.object({ token: z.string().min(1).max(200), locationId: z.string().min(1), position: Position.optional() }));
  return json(await scan(v, token, locationId, position));
});
