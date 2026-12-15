import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/client";

export const SESSION_COOKIE = "sp_session";
const SESSION_DAYS = 30;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Creates a session and sets the cookie. Returns the token too, for native apps that send it
 * as `Authorization: Bearer …` instead of a cookie. Call only from a Server Function or Route Handler.
 */
export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.session.create({ data: { id: hashToken(token), userId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return token;
}

/** The session token from the cookie, or from a native app's Bearer header. */
async function sessionToken(): Promise<string | undefined> {
  const fromCookie = (await cookies()).get(SESSION_COOKIE)?.value;
  if (fromCookie) return fromCookie;
  const auth = (await headers()).get("authorization");
  const m = auth?.match(/^Bearer\s+([A-Za-z0-9_-]{20,200})$/);
  return m?.[1];
}

export async function destroySession() {
  const store = await cookies();
  const token = await sessionToken();
  if (token) await db.session.deleteMany({ where: { id: hashToken(token) } });
  store.delete(SESSION_COOKIE);
}

export type CurrentUser = { id: string; email: string; name: string; role: Role };

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = await sessionToken();
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { id: hashToken(token) },
    include: { user: { select: { id: true, email: true, name: true, role: true } } },
  });
  if (!session || session.expiresAt <= new Date()) return null;
  return session.user;
}

export class AuthError extends Error {
  constructor(public status: 401 | 403) {
    super(status === 401 ? "Sign in required" : "Not allowed");
  }
}

export async function requireUser(...roles: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError(401);
  if (roles.length && !roles.includes(user.role)) throw new AuthError(403);
  return user;
}
