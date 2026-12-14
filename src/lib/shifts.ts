import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api";

/**
 * Staff shifts: each institution staff member's regular working hours and days.
 * Institution admins, HR and platform admins edit them; every change is logged.
 * Callers pass institutionId from the session (or, for platform admins, the chosen institution).
 */

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const ShiftInput = z.object({
  userIds: z.array(z.string().min(1)).min(1, "Choose at least one person").max(500),
  startTime: z.string().regex(HHMM, "Start time must be HH:MM"),
  endTime: z.string().regex(HHMM, "End time must be HH:MM"),
  days: z.array(z.number().int().min(1).max(7)).min(1, "Choose at least one working day").max(7),
  note: z.string().trim().max(200).optional().transform((v) => v || null),
}).refine((v) => v.startTime !== v.endTime, { message: "Start and end time can’t be the same", path: ["endTime"] });
export type ShiftInput = z.infer<typeof ShiftInput>;

/** "Mon–Fri", "Mon, Wed, Sat", "Every day". */
export function describeDays(days: number[]): string {
  const d = [...new Set(days)].sort((a, b) => a - b);
  if (d.length === 7) return "Every day";
  const runs: string[] = [];
  for (let i = 0; i < d.length; ) {
    let j = i;
    while (j + 1 < d.length && d[j + 1] === d[j] + 1) j++;
    runs.push(j - i >= 2 ? `${DAY_NAMES[d[i] - 1]}–${DAY_NAMES[d[j] - 1]}` : d.slice(i, j + 1).map((x) => DAY_NAMES[x - 1]).join(", "));
    i = j + 1;
  }
  return runs.join(", ");
}

export function describeShift(s: { startTime: string; endTime: string; days: number[]; note?: string | null }): string {
  const overnight = s.endTime < s.startTime ? " (next day)" : "";
  return `${s.startTime}–${s.endTime}${overnight} · ${describeDays(s.days)}${s.note ? ` · ${s.note}` : ""}`;
}

/** Hours per working day, handling overnight shifts. */
export function shiftHours(startTime: string, endTime: string): number {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  let d = m(endTime) - m(startTime);
  if (d <= 0) d += 24 * 60;
  return Math.round((d / 60) * 100) / 100;
}

export async function listShifts(institutionId: string) {
  const [staff, history] = await Promise.all([
    db.institutionStaff.findMany({
      where: { institutionId },
      orderBy: { user: { name: "asc" } },
      select: {
        staffRole: true,
        user: { select: { id: true, name: true, email: true } },
        shift: { select: { startTime: true, endTime: true, days: true, note: true, updatedAt: true } },
      },
    }),
    db.shiftChange.findMany({
      where: { institutionId }, orderBy: { createdAt: "desc" }, take: 50,
      select: { id: true, staffName: true, changedByName: true, summary: true, createdAt: true },
    }),
  ]);
  return {
    staff: staff.map((s) => ({ ...s.user, staffRole: s.staffRole, shift: s.shift ? { ...s.shift, hours: shiftHours(s.shift.startTime, s.shift.endTime) } : null })),
    history,
  };
}

/** Sets the same shift for one or more staff of this institution. */
export async function setShifts(institutionId: string, actor: { id: string; name: string }, input: ShiftInput) {
  const ids = [...new Set(input.userIds)];
  const days = [...new Set(input.days)].sort((a, b) => a - b);
  const staff = await db.institutionStaff.findMany({
    where: { institutionId, userId: { in: ids } },
    select: { userId: true, user: { select: { name: true } } },
  });
  if (staff.length !== ids.length) throw new ApiError(400, "UNKNOWN_STAFF", "Some of those people aren’t staff at this institution");
  const data = { startTime: input.startTime, endTime: input.endTime, days, note: input.note, updatedById: actor.id };
  const summary = describeShift(data);
  await db.$transaction([
    ...staff.map((s) => db.staffShift.upsert({ where: { userId: s.userId }, create: { userId: s.userId, ...data }, update: data })),
    db.shiftChange.createMany({
      data: staff.map((s) => ({ institutionId, userId: s.userId, staffName: s.user.name, changedById: actor.id, changedByName: actor.name, summary })),
    }),
  ]);
  return { updated: staff.length, summary };
}

export async function clearShift(institutionId: string, actor: { id: string; name: string }, userId: string) {
  const s = await db.institutionStaff.findFirst({
    where: { institutionId, userId }, select: { user: { select: { name: true } }, shift: { select: { userId: true } } },
  });
  if (!s) throw new ApiError(404, "NOT_FOUND", "Staff member not found");
  if (!s.shift) return { ok: true };
  await db.$transaction([
    db.staffShift.delete({ where: { userId } }),
    db.shiftChange.create({ data: { institutionId, userId, staffName: s.user.name, changedById: actor.id, changedByName: actor.name, summary: "Shift cleared" } }),
  ]);
  return { ok: true };
}
