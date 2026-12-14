import { z } from "zod";

export const Product = z.object({
  name: z.string().trim().min(2).max(60),
  priceCents: z.number().int().positive().max(10_000_000),
  isDefault: z.boolean().optional(),
  active: z.boolean().optional(),
});
