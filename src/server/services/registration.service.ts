import { db, type Tx } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { assertEventAccess, type Actor } from "@/lib/auth/access";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/security/rate-limit";
import { generateToken } from "@/lib/security/tokens";
import { PUBLIC_EVENT_STATUSES } from "@/lib/public-pages";
import { ticketAvailability, type TicketAvailability } from "@/lib/registration/tickets";
import { parseFieldSettings, type FieldSettings } from "@/lib/registration/settings";
import { readQuestion, type Question } from "@/lib/registration/questions";
import { parseRegistrationInput, type RawRegistration } from "@/lib/registration/answers";
import {
  canChangeStatus,
  canGuestCancel,
  registrationState,
  statusForNewRegistration,
  type ClosedReason,
  type GuestStatus,
  type RegistrationState,
} from "@/lib/registration/state";
import { writeAudit } from "./audit.service";
import type { NotGoingReason, Prisma } from "@/generated/prisma/client";

// ───────── Capacity, computed inside the event lock ─────────

/**
 * Serialises every change that can take or free a seat on this event. Two guests can never take the
 * same last seat, and an approval can never push the event past capacity.
 */
async function lockEvent(tx: Tx, eventId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Event" WHERE "id" = ${eventId} FOR UPDATE`;
}

interface TicketRow {
  id: string;
  name: string;
  description: string | null;
  position: number;
  capacity: number | null;
  salesStartAt: Date | null;
  salesEndAt: Date | null;
  requireApproval: boolean;
  hiddenAt: Date | null;
}

async function capacityContext(client: Tx | typeof db, eventId: string, now: Date) {
  const [event, tickets, goingByTicket] = await Promise.all([
    client.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        status: true,
        date: true,
        registrationEnabled: true,
        registrationCapacity: true,
        waitlistEnabled: true,
        allowGuestCancel: true,
        registrationFields: true,
        createdBy: { select: { suspendedAt: true } },
        days: { orderBy: { dayNumber: "desc" }, take: 1, select: { date: true } },
      },
    }),
    client.ticketType.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
    client.registration.groupBy({ by: ["ticketTypeId"], where: { eventId, status: "GOING" }, _count: { _all: true } }),
  ]);
  if (!event) throw new AppError("NOT_FOUND", "Event not found.");
  const goingOn = (ticketId: string) => goingByTicket.find((g) => g.ticketTypeId === ticketId)?._count._all ?? 0;
  const eventGoing = goingByTicket.reduce((s, g) => s + g._count._all, 0);
  const availability = new Map<string, TicketAvailability>(
    tickets.map((t) => [t.id, ticketAvailability({ ticket: t, goingOnTicket: goingOn(t.id), now })]),
  );
  // A suspended organizer's registration is switched off, like their check-in.
  const enabled = event.registrationEnabled && !event.createdBy.suspendedAt;
  const { state, reason } = registrationState({
    enabled,
    eventStatus: event.status,
    lastDay: event.days[0]?.date ?? event.date,
    capacity: event.registrationCapacity,
    going: eventGoing,
    waitlistEnabled: event.waitlistEnabled,
    tickets: tickets.map((t) => availability.get(t.id)!),
    now,
  });
  return { event, tickets: tickets as TicketRow[], goingOn, eventGoing, availability, state, reason };
}

// ───────── Public form ─────────

export interface PublicTicket {
  id: string;
  name: string;
  description: string | null;
  availability: Exclude<TicketAvailability, "HIDDEN">;
  salesStartAt: Date | null;
  salesEndAt: Date | null;
  requireApproval: boolean;
}

export interface PublicRegistration {
  state: RegistrationState;
  reason: ClosedReason | null;
  /** Ticket names are only shown when guests have more than one to choose from. */
  showTicketNames: boolean;
  tickets: PublicTicket[];
  questions: Question[];
  fields: FieldSettings;
}

/**
 * What the public event page needs to render the registration card and form. Explicit fields only:
 * no counts, no remaining seats, no capacities and nothing about other guests.
 */
export async function getPublicRegistration(eventId: string, now: Date = new Date()): Promise<PublicRegistration> {
  const [ctx, questions] = await Promise.all([
    capacityContext(db, eventId, now),
    db.registrationQuestion.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] }),
  ]);
  const visible = ctx.tickets.filter((t) => !t.hiddenAt);
  return {
    state: ctx.state,
    reason: ctx.reason,
    showTicketNames: visible.length > 1,
    tickets: visible.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
      availability: ctx.availability.get(t.id) as PublicTicket["availability"],
      salesStartAt: t.salesStartAt,
      salesEndAt: t.salesEndAt,
      requireApproval: t.requireApproval,
    })),
    questions: questions.map(readQuestion),
    fields: parseFieldSettings(ctx.event.registrationFields),
  };
}

export interface SubmitInput extends RawRegistration {
  ticketTypeId?: unknown;
  /** Hidden field that people never see. Bots that fill every input fill it too. */
  honeypot?: unknown;
}

export type SubmitResult =
  | { submitted: true; status: "GOING" | "PENDING" | "WAITLIST"; registrationId: string; ticketName: string | null }
  | { submitted: true; status: "IGNORED"; registrationId: null; ticketName: null };

const OUTCOME_ERROR = {
  CLOSED: () => new AppError("REGISTRATION_CLOSED", "Registration for this event is closed."),
  FULL: () => new AppError("REGISTRATION_FULL", "This event is full."),
  SOLD_OUT: () => new AppError("REGISTRATION_FULL", "This ticket is sold out. Choose another ticket."),
  TICKET_UNAVAILABLE: () => new AppError("REGISTRATION_CLOSED", "This ticket is not available right now."),
};

/**
 * A guest registers from the public event page. No account or sign-in, as in Luma.
 * Existing participants keep their stored name and details; only the registration is added.
 */
export async function submitRegistration(eventSlug: string, raw: SubmitInput, ctx: { ip: string }, now: Date = new Date()): Promise<SubmitResult> {
  await enforceRateLimit(RATE_LIMITS.registration, ctx.ip);
  if (typeof raw.honeypot === "string" && raw.honeypot.trim() !== "") {
    return { submitted: true, status: "IGNORED", registrationId: null, ticketName: null };
  }
  if (!/^[a-z0-9-]{1,80}$/.test(eventSlug)) throw new AppError("NOT_FOUND", "Event not found.");
  const found = await db.event.findUnique({ where: { slug: eventSlug }, select: { id: true, status: true, registrationFields: true } });
  if (!found || !PUBLIC_EVENT_STATUSES.includes(found.status)) throw new AppError("NOT_FOUND", "Event not found.");
  const eventId = found.id;

  const questions = (await db.registrationQuestion.findMany({ where: { eventId }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] })).map(readQuestion);
  const parsed = parseRegistrationInput(raw, questions, parseFieldSettings(found.registrationFields));
  if (!parsed.ok) throw new AppError("INVALID_INPUT", parsed.error);
  const input = parsed.value;
  await enforceRateLimit(RATE_LIMITS.registrationEmail, `${eventId}:${input.email}`);

  return db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const c = await capacityContext(tx, eventId, now);
    if (c.state === "CLOSED") throw OUTCOME_ERROR.CLOSED();

    const visible = c.tickets.filter((t) => !t.hiddenAt);
    const chosenId = typeof raw.ticketTypeId === "string" && raw.ticketTypeId ? raw.ticketTypeId : visible.length === 1 ? visible[0].id : "";
    const ticket = c.tickets.find((t) => t.id === chosenId);
    if (!ticket) throw new AppError("INVALID_INPUT", "Choose a ticket.");

    const existingParticipant = await tx.participant.findUnique({ where: { email: input.email }, select: { id: true } });
    const existing = existingParticipant
      ? await tx.registration.findUnique({ where: { eventId_participantId: { eventId, participantId: existingParticipant.id } } })
      : null;
    if (existing && existing.status !== "NOT_GOING") {
      throw new AppError("ALREADY_REGISTERED", "You have already registered for this event.");
    }
    if (existing?.notGoingReason === "DECLINED") {
      throw new AppError("FORBIDDEN", "You cannot register for this event. Please contact the organizer.");
    }

    const outcome = statusForNewRegistration({ state: c.state, ticket: c.availability.get(ticket.id)!, requireApproval: ticket.requireApproval });
    if (!outcome.ok) throw OUTCOME_ERROR[outcome.reason]();

    // Upsert with an empty update: a participant record shared with other events is never rewritten.
    const participant =
      existingParticipant ??
      (await tx.participant.upsert({
        where: { email: input.email },
        update: {},
        create: { name: input.name, email: input.email, phone: input.phone, organization: input.organization, role: input.role },
        select: { id: true },
      }));

    const data = {
      ticketTypeId: ticket.id,
      status: outcome.status,
      notGoingReason: null,
      source: "FORM" as const,
      answers: input.answers as unknown as Prisma.InputJsonValue,
      decidedAt: null,
      decidedById: null,
      cancelledAt: null,
    };
    // A guest who cancelled re-registers on the same row (one registration per person per event).
    const registration = existing
      ? await tx.registration.update({ where: { id: existing.id }, data })
      : await tx.registration.create({
          data: { ...data, eventId, participantId: participant.id, registrationId: `REG-${generateToken(8).toUpperCase()}` },
        });

    await writeAudit(
      {
        userId: null,
        action: "REGISTRATION_SUBMITTED",
        entityType: "Registration",
        entityId: registration.id,
        metadata: { eventId, ticketTypeId: ticket.id, status: outcome.status, reregistered: Boolean(existing) },
      },
      tx,
    );
    return {
      submitted: true as const,
      status: outcome.status,
      registrationId: registration.registrationId,
      ticketName: visible.length > 1 ? ticket.name : null,
    };
  });
}

/** The signed-in participant's own registration for an event (for the event page card). */
export async function getGuestRegistration(participantId: string, eventId: string) {
  const reg = await db.registration.findUnique({
    where: { eventId_participantId: { eventId, participantId } },
    select: { status: true, notGoingReason: true, registrationId: true, ticketType: { select: { name: true } } },
  });
  return reg;
}

// ───────── Organizer decisions ─────────

const BLOCK_MESSAGE = {
  EVENT_FULL: "The event is at capacity. Raise the capacity or free a seat first.",
  TICKET_FULL: "This ticket is at capacity. Raise its capacity or free a seat first.",
  HAS_CERTIFICATES: "This guest already has certificates, so they stay Going.",
  NO_CHANGE: "The guest already has this status.",
} as const;

async function registrationOf(tx: Tx, eventId: string, registrationDbId: string) {
  const reg = await tx.registration.findUnique({ where: { id: registrationDbId } });
  if (!reg || reg.eventId !== eventId) throw new AppError("NOT_FOUND", "Registration not found.");
  return reg;
}

/** Approve, decline, move to the waitlist, or change any guest's status. Capacity-guarded and audited. */
export async function changeRegistrationStatus(
  actor: Actor,
  eventId: string,
  registrationDbId: string,
  to: GuestStatus,
  reason: NotGoingReason = "DECLINED",
) {
  await assertEventAccess(actor, eventId);
  if (!["GOING", "PENDING", "WAITLIST", "NOT_GOING"].includes(to)) throw new AppError("INVALID_INPUT", "Invalid status.");
  if (to === "NOT_GOING" && reason !== "DECLINED" && reason !== "CANCELLED") throw new AppError("INVALID_INPUT", "Invalid reason.");
  await db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const reg = await registrationOf(tx, eventId, registrationDbId);
    const c = await capacityContext(tx, eventId, new Date());
    const ticket = c.tickets.find((t) => t.id === reg.ticketTypeId);
    const hasCertificates = (await tx.certificate.count({ where: { eventId, participantId: reg.participantId } })) > 0;
    const check = canChangeStatus({
      from: reg.status,
      to,
      eventGoing: c.eventGoing,
      eventCapacity: c.event.registrationCapacity,
      ticketGoing: c.goingOn(reg.ticketTypeId),
      ticketCapacity: ticket?.capacity ?? null,
      hasCertificates,
    });
    if (!check.ok) throw new AppError("CONFLICT", BLOCK_MESSAGE[check.reason]);
    await tx.registration.update({
      where: { id: reg.id },
      data: {
        status: to,
        notGoingReason: to === "NOT_GOING" ? reason : null,
        cancelledAt: to === "NOT_GOING" && reason === "CANCELLED" ? new Date() : null,
        decidedAt: new Date(),
        decidedById: actor.id,
      },
    });
    await writeAudit(
      {
        userId: actor.id,
        action: "REGISTRATION_STATUS_CHANGED",
        entityType: "Registration",
        entityId: reg.id,
        metadata: { eventId, participantId: reg.participantId, from: reg.status, to, ...(to === "NOT_GOING" ? { reason } : {}) },
      },
      tx,
    );
  });
}

/**
 * Approves pending guests oldest first, only while seats remain on the event and on each guest's ticket.
 * Returns how many were approved and how many are still pending for lack of space.
 */
export async function approveAllPending(actor: Actor, eventId: string): Promise<{ approved: number; remaining: number }> {
  await assertEventAccess(actor, eventId);
  return db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const c = await capacityContext(tx, eventId, new Date());
    const pending = await tx.registration.findMany({ where: { eventId, status: "PENDING" }, orderBy: { createdAt: "asc" } });
    let eventGoing = c.eventGoing;
    const ticketGoing = new Map(c.tickets.map((t) => [t.id, c.goingOn(t.id)]));
    let approved = 0;
    for (const reg of pending) {
      const ticket = c.tickets.find((t) => t.id === reg.ticketTypeId);
      const check = canChangeStatus({
        from: "PENDING",
        to: "GOING",
        eventGoing,
        eventCapacity: c.event.registrationCapacity,
        ticketGoing: ticketGoing.get(reg.ticketTypeId) ?? 0,
        ticketCapacity: ticket?.capacity ?? null,
        hasCertificates: false,
      });
      if (!check.ok) continue;
      await tx.registration.update({ where: { id: reg.id }, data: { status: "GOING", notGoingReason: null, decidedAt: new Date(), decidedById: actor.id } });
      await writeAudit(
        {
          userId: actor.id,
          action: "REGISTRATION_STATUS_CHANGED",
          entityType: "Registration",
          entityId: reg.id,
          metadata: { eventId, participantId: reg.participantId, from: "PENDING", to: "GOING", bulk: true },
        },
        tx,
      );
      eventGoing++;
      ticketGoing.set(reg.ticketTypeId, (ticketGoing.get(reg.ticketTypeId) ?? 0) + 1);
      approved++;
    }
    return { approved, remaining: pending.length - approved };
  });
}

// ───────── Guest cancelling ─────────

/** The guest cancels from the certificate portal. Seats are not refilled automatically from the waitlist. */
export async function cancelRegistration(participantId: string, eventId: string) {
  await enforceRateLimit(RATE_LIMITS.registrationCancel, participantId);
  await db.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const reg = await tx.registration.findUnique({ where: { eventId_participantId: { eventId, participantId } } });
    if (!reg) throw new AppError("NOT_FOUND", "Registration not found.");
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId }, select: { allowGuestCancel: true } });
    const checkedIn = (await tx.attendance.count({ where: { eventId, participantId } })) > 0;
    if (!canGuestCancel({ allowGuestCancel: event.allowGuestCancel, status: reg.status, checkedIn })) {
      throw new AppError(
        "CONFLICT",
        checkedIn ? "You have already checked in, so this registration cannot be cancelled." : "This registration cannot be cancelled. Please contact the organizer.",
      );
    }
    await tx.registration.update({
      where: { id: reg.id },
      data: { status: "NOT_GOING", notGoingReason: "CANCELLED", cancelledAt: new Date() },
    });
    await writeAudit(
      {
        userId: null,
        action: "REGISTRATION_CANCELLED",
        entityType: "Registration",
        entityId: reg.id,
        metadata: { eventId, participantId, from: reg.status },
      },
      tx,
    );
  });
}
