import { handler, json } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { coffeeState } from "@/lib/coffee/service";

/** Student: Coffee Redeem page state. */
export const GET = handler(async () => json(await coffeeState(await requireUser("STUDENT"))));
