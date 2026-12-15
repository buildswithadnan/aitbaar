import { db } from "@/lib/db/client";
import type { Prisma } from "@/generated/prisma/client";

export interface EventStats {
  registered: number;
  present: number;
  absent: number;
  attendanceRate: number;
  eligible: number;
  certificates: number;
}

export async function getEventStats(eventId: string): Promise<EventStats> {
  const [event, registered, present, certificates] = await Promise.all([
    db.event.findUnique({
      where: { id: eventId },
      select: { certificateEnabled: true, certificateTemplateId: true },
    }),
    db.registration.count({ where: { eventId } }),
    db.attendance.count({ where: { eventId, status: "PRESENT" } }),
    db.certificate.count({ where: { eventId } }),
  ]);
  const certificateReady = Boolean(event?.certificateEnabled && event.certificateTemplateId);
  return {
    registered,
    present,
    absent: Math.max(0, registered - present),
    attendanceRate: registered === 0 ? 0 : Math.round((present / registered) * 1000) / 10,
    eligible: certificateReady ? present : 0,
    certificates,
  };
}

export async function findEvents(where: Prisma.EventWhereInput, skip: number, take: number) {
  const [total, events] = await Promise.all([
    db.event.count({ where }),
    db.event.findMany({
      where,
      orderBy: { date: "desc" },
      skip,
      take,
      include: { _count: { select: { registrations: true, attendances: true, certificates: true } } },
    }),
  ]);
  return { total, events };
}
