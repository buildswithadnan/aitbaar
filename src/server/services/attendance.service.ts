import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/security/rate-limit";
import { emailSchema, normalizeEmail } from "@/lib/validation/email";
import { assertEventAccess, type Actor } from "@/lib/auth/access";
import { assertTransition } from "@/features/events/state";
import { getEventStats } from "@/server/repositories/event.repository";
import { writeAudit } from "./audit.service";
import { Prisma } from "@/generated/prisma/client";

const TOKEN_PATTERN = /^[A-Za-z0-9]{8,32}$/;

export async function openAttendance(actor: Actor, eventId: string) {
  await assertEventAccess(actor, eventId);
  return db.$transaction(async (tx) => {
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    assertTransition(event.status, "ATTENDANCE_OPEN");
    const updated = await tx.event.update({
      where: { id: eventId },
      data: { status: "ATTENDANCE_OPEN", attendanceStatus: "OPEN" },
    });
    await writeAudit({ userId: actor.id, action: "ATTENDANCE_OPENED", entityType: "Event", entityId: eventId }, tx);
    return updated;
  });
}

export async function closeAttendance(actor: Actor, eventId: string) {
  await assertEventAccess(actor, eventId);
  return db.$transaction(async (tx) => {
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    assertTransition(event.status, "ATTENDANCE_CLOSED");
    const updated = await tx.event.update({
      where: { id: eventId },
      data: { status: "ATTENDANCE_CLOSED", attendanceStatus: "CLOSED" },
    });
    await writeAudit({ userId: actor.id, action: "ATTENDANCE_CLOSED", entityType: "Event", entityId: eventId }, tx);
    return updated;
  });
}

/** Public lookup used by the attendance page. Exposes only non-sensitive event details. */
export async function getEventForAttendance(token: string) {
  if (!TOKEN_PATTERN.test(token)) return null;
  const event = await db.event.findUnique({
    where: { attendanceToken: token },
    select: {
      id: true,
      name: true,
      date: true,
      startTime: true,
      endTime: true,
      location: true,
      attendanceStatus: true,
      createdBy: { select: { suspendedAt: true } },
    },
  });
  if (!event) return null;
  const { createdBy, ...rest } = event;
  // Same page state as a closed event when the organizer is suspended.
  return createdBy.suspendedAt ? { ...rest, attendanceStatus: "CLOSED" as const } : rest;
}

/**
 * Participant self check-in. The server alone decides eligibility:
 * token → event → attendance open → email → participant → registered for THIS event → not duplicate.
 */
export async function markAttendance(token: string, emailInput: string, ctx: { ip: string }) {
  await enforceRateLimit(RATE_LIMITS.attendance, ctx.ip);

  if (!TOKEN_PATTERN.test(token)) throw new AppError("ATTENDANCE_INVALID_LINK", "Invalid attendance link.");
  const event = await db.event.findUnique({
    where: { attendanceToken: token },
    select: { id: true, name: true, attendanceStatus: true, createdBy: { select: { suspendedAt: true } } },
  });
  if (!event) throw new AppError("ATTENDANCE_INVALID_LINK", "Invalid attendance link.");
  // A suspended organizer's check-in is switched off without touching the event's own state.
  if (event.attendanceStatus !== "OPEN" || event.createdBy.suspendedAt) {
    throw new AppError("ATTENDANCE_CLOSED", "Attendance is currently closed.");
  }

  const parsed = emailSchema.safeParse(emailInput);
  if (!parsed.success) throw new AppError("INVALID_INPUT", "Enter a valid email address.");
  const email = parsed.data;
  await enforceRateLimit(RATE_LIMITS.attendanceEmail, `${event.id}:${email}`);

  const registration = await db.registration.findFirst({
    where: { eventId: event.id, participant: { email } },
    select: { participantId: true },
  });
  if (!registration) throw new AppError("NOT_REGISTERED", "This email is not registered for this event.");

  try {
    await db.attendance.create({
      data: { eventId: event.id, participantId: registration.participantId, status: "PRESENT" },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new AppError("ALREADY_CHECKED_IN", "Your attendance has already been recorded.");
    }
    throw e;
  }
  return { eventName: event.name };
}

export async function getAttendance(
  actor: Actor,
  eventId: string,
  opts: { q?: string; filter?: "all" | "present" | "absent"; page?: number; pageSize?: number } = {},
) {
  await assertEventAccess(actor, eventId);
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.RegistrationWhereInput = {
    eventId,
    ...(opts.filter === "present" ? { participant: { attendances: { some: { eventId } } } } : {}),
    ...(opts.filter === "absent" ? { participant: { attendances: { none: { eventId } } } } : {}),
    ...(q
      ? {
          AND: [
            {
              OR: [
                { participant: { name: { contains: q, mode: "insensitive" } } },
                { participant: { email: { contains: normalizeEmail(q) } } },
                { participant: { organization: { contains: q, mode: "insensitive" } } },
              ],
            },
          ],
        }
      : {}),
  };
  const [total, regs, stats] = await Promise.all([
    db.registration.count({ where }),
    db.registration.findMany({
      where,
      orderBy: { participant: { name: "asc" } },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { participant: true },
    }),
    getEventStats(eventId),
  ]);
  const attendances = await db.attendance.findMany({
    where: { eventId, participantId: { in: regs.map((r) => r.participantId) } },
  });
  const byParticipant = new Map(attendances.map((a) => [a.participantId, a]));
  return {
    total,
    page,
    pageSize,
    stats,
    items: regs.map((r) => ({
      participantId: r.participantId,
      name: r.participant.name,
      email: r.participant.email,
      organization: r.participant.organization,
      status: byParticipant.has(r.participantId) ? ("PRESENT" as const) : ("ABSENT" as const),
      checkedInAt: byParticipant.get(r.participantId)?.checkedInAt ?? null,
    })),
  };
}

/** Manual correction by staff. Only participants registered for the event can be marked present. */
export async function setAttendanceManually(
  actor: Actor,
  eventId: string,
  participantId: string,
  present: boolean,
) {
  await assertEventAccess(actor, eventId);
  const registration = await db.registration.findUnique({
    where: { eventId_participantId: { eventId, participantId } },
    select: { id: true },
  });
  if (!registration) throw new AppError("NOT_REGISTERED", "This participant is not registered for this event.");

  await db.$transaction(async (tx) => {
    const before = await tx.attendance.findUnique({
      where: { eventId_participantId: { eventId, participantId } },
    });
    if (present && !before) {
      await tx.attendance.create({ data: { eventId, participantId, status: "PRESENT" } });
    } else if (!present && before) {
      await tx.attendance.delete({ where: { id: before.id } });
    } else {
      return; // no change
    }
    await writeAudit(
      {
        userId: actor.id,
        action: "ATTENDANCE_MANUALLY_UPDATED",
        entityType: "Attendance",
        entityId: `${eventId}:${participantId}`,
        metadata: { eventId, participantId, from: before ? "PRESENT" : "ABSENT", to: present ? "PRESENT" : "ABSENT" },
      },
      tx,
    );
  });
}
