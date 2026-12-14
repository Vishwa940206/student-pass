import { db } from "@/lib/db";
import { handler, json } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";

export const GET = handler(async () => {
  // Signed-out is a normal state here, not an error: { user: null }.
  const user = await getCurrentUser();
  if (!user) return json({ user: null, student: null, staff: null, cafe: null });
  const student = await db.studentProfile.findUnique({
    where: { userId: user.id },
    select: {
      studentNumber: true,
      programme: true,
      verificationStatus: true,
      validUntil: true,
      passState: true,
      cardSkin: true,
      institution: { select: { id: true, name: true, shortName: true } },
    },
  });
  const staff =
    user.role === "INSTITUTION_STAFF"
      ? await db.institutionStaff.findUnique({
          where: { userId: user.id },
          select: { staffRole: true, institution: { select: { id: true, name: true, shortName: true } } },
        })
      : null;
  const m = user.role === "MERCHANT_STAFF"
    ? await db.merchantStaff.findUnique({ where: { userId: user.id }, select: { merchantRole: true, merchant: { select: { name: true, coffeePartner: true } } } })
    : null;
  const cafe = m?.merchant.coffeePartner ? { name: m.merchant.name, role: m.merchantRole } : null;
  return json({ user, student, staff, cafe });
});
