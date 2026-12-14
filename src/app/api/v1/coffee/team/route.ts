import { handler, json } from "@/lib/api";
import { requirePartnerAdmin } from "@/lib/coffee/access";
import { team } from "@/lib/coffee/team";

/** Café admins: outlets and logins. */
export const GET = handler(async () => json(await team(await requirePartnerAdmin())));
