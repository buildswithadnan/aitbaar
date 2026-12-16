import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { generateToken } from "@/lib/security/tokens";
import { deriveCertificateCode, eventInputSchema, slugify } from "@/lib/validation/event";
import { assertEventAccess, assertTemplateAccess, type Actor } from "@/lib/auth/access";
import { assertTransition } from "@/features/events/state";
import { findEvents, getEventStats } from "@/server/repositories/event.repository";
import { writeAudit } from "./audit.service";
import { ensureOrganizerProfile } from "./organizer-profile.service";
import { Prisma, type EventStatus } from "@/generated/prisma/client";

function parseInput(raw: unknown) {
  const parsed = eventInputSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError("INVALID_INPUT", parsed.error.issues[0]?.message ?? "Invalid event details.");
  }
  return parsed.data;
}

export async function createEvent(actor: Actor, raw: unknown) {
  const input = parseInput(raw);
  // The event's public URL lives under the organizer's public page, so make sure one exists.
  await ensureOrganizerProfile(actor);
  const certificateCode = input.certificateCode ?? deriveCertificateCode(input.name);
  const base = slugify(input.name);

  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${generateToken(4).toLowerCase()}`;
    try {
      return await db.$transaction(async (tx) => {
        const event = await tx.event.create({
          data: {
            name: input.name,
            slug,
            description: input.description,
            date: input.date,
            startTime: input.startTime,
            endTime: input.endTime,
            location: input.location,
            certificateCode,
            attendanceToken: generateToken(10),
            createdById: actor.id,
          },
        });
        await writeAudit(
          { userId: actor.id, action: "EVENT_CREATED", entityType: "Event", entityId: event.id, metadata: { name: event.name } },
          tx,
        );
        return event;
      });
    } catch (e) {
      // Slug or attendance token collision: retry with a fresh suffix/token.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
  throw new AppError("CONFLICT", "Could not create the event. Please try again.");
}

export async function updateEvent(actor: Actor, eventId: string, raw: unknown) {
  await assertEventAccess(actor, eventId);
  const input = parseInput(raw);
  return db.$transaction(async (tx) => {
    const event = await tx.event.update({
      where: { id: eventId },
      data: {
        name: input.name,
        description: input.description,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        location: input.location,
        ...(input.certificateCode ? { certificateCode: input.certificateCode } : {}),
      },
    });
    await writeAudit(
      { userId: actor.id, action: "EVENT_UPDATED", entityType: "Event", entityId: eventId, metadata: { fields: "details" } },
      tx,
    );
    return event;
  });
}

export async function getEvent(actor: Actor, eventId: string) {
  await assertEventAccess(actor, eventId);
  const event = await db.event.findUnique({
    where: { id: eventId },
    include: { certificateTemplate: { select: { id: true, name: true } } },
  });
  if (!event) throw new AppError("NOT_FOUND", "Event not found.");
  return event;
}

export async function getEventWithStats(actor: Actor, eventId: string) {
  const event = await getEvent(actor, eventId);
  return { event, stats: await getEventStats(eventId) };
}

export async function listEvents(actor: Actor, opts: { page?: number; pageSize?: number; q?: string } = {}) {
  const pageSize = opts.pageSize ?? 20;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.EventWhereInput = {
    ...(actor.role === "ADMIN" ? {} : { createdById: actor.id }),
    ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
  };
  const { total, events } = await findEvents(where, (page - 1) * pageSize, pageSize);
  return { total, page, pageSize, events };
}

/** Manual workflow moves (publish, mark ongoing, complete, …). Attendance has its own functions. */
export async function transitionEvent(actor: Actor, eventId: string, to: EventStatus) {
  await assertEventAccess(actor, eventId);
  if (to === "ATTENDANCE_OPEN" || to === "ATTENDANCE_CLOSED") {
    throw new AppError("INVALID_TRANSITION", "Use the attendance controls to open or close attendance.");
  }
  return db.$transaction(async (tx) => {
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    assertTransition(event.status, to);
    const updated = await tx.event.update({
      where: { id: eventId },
      data: {
        status: to,
        // Completing an event always closes attendance.
        ...(to === "COMPLETED" || to === "DRAFT" ? { attendanceStatus: "CLOSED" } : {}),
      },
    });
    await writeAudit(
      {
        userId: actor.id,
        action: "EVENT_UPDATED",
        entityType: "Event",
        entityId: eventId,
        metadata: { statusFrom: event.status, statusTo: to },
      },
      tx,
    );
    return updated;
  });
}

export async function updateCertificateSettings(
  actor: Actor,
  eventId: string,
  settings: { enabled: boolean; templateId: string | null },
) {
  await assertEventAccess(actor, eventId);
  if (settings.templateId) {
    const template = await db.certificateTemplate.findUnique({
      where: { id: settings.templateId },
      select: { createdById: true },
    });
    assertTemplateAccess(actor, template);
  }
  if (settings.enabled && !settings.templateId) {
    throw new AppError("INVALID_INPUT", "Select a certificate template before enabling certificates.");
  }
  return db.$transaction(async (tx) => {
    const event = await tx.event.update({
      where: { id: eventId },
      data: { certificateEnabled: settings.enabled, certificateTemplateId: settings.templateId },
    });
    await writeAudit(
      {
        userId: actor.id,
        action: "EVENT_UPDATED",
        entityType: "Event",
        entityId: eventId,
        metadata: { certificateEnabled: settings.enabled, templateId: settings.templateId },
      },
      tx,
    );
    return event;
  });
}

/** The organizer's own dashboard numbers. (The platform admin has getPlatformSummary.) */
export async function getDashboardSummary(actor: Actor) {
  const scope: Prisma.EventWhereInput = actor.role === "ADMIN" ? {} : { createdById: actor.id };
  const templateScope = actor.role === "ADMIN" ? {} : { createdById: actor.id };
  const [events, participants, attendance, certificates, templates, recent, live] = await Promise.all([
    db.event.count({ where: scope }),
    db.registration.count({ where: { event: scope } }),
    db.attendance.count({ where: { event: scope } }),
    db.certificate.count({ where: { event: scope } }),
    db.certificateTemplate.count({ where: templateScope }),
    db.event.findMany({
      where: scope,
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { _count: { select: { registrations: true, attendances: true, certificates: true } } },
    }),
    db.event.findMany({
      where: { ...scope, attendanceStatus: "OPEN" },
      orderBy: { date: "desc" },
      take: 5,
      include: { _count: { select: { registrations: true, attendances: true } } },
    }),
  ]);
  return { events, participants, attendance, certificates, templates, recent, live };
}
