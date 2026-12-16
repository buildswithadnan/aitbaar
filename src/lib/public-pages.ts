import type { AttendanceState, EventStatus } from "@/generated/prisma/client";

/** Events in these states are visible on public pages. Drafts are never public. */
export const PUBLIC_EVENT_STATUSES: EventStatus[] = [
  "PUBLISHED",
  "ONGOING",
  "ATTENDANCE_OPEN",
  "ATTENDANCE_CLOSED",
  "COMPLETED",
];

export type PublicEventPhase = "CHECKIN_OPEN" | "TODAY" | "UPCOMING" | "COMPLETED" | "PAST";

export const PUBLIC_PHASE_LABEL: Record<PublicEventPhase, string> = {
  CHECKIN_OPEN: "Check-in open",
  TODAY: "Today",
  UPCOMING: "Upcoming",
  COMPLETED: "Completed",
  PAST: "Past",
};

const dayStartUtc = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/** A visitor-friendly state for an event, derived from its date and workflow status. */
export function publicEventPhase(
  event: { date: Date; status: EventStatus; attendanceStatus: AttendanceState },
  now: Date = new Date(),
): PublicEventPhase {
  if (event.attendanceStatus === "OPEN") return "CHECKIN_OPEN";
  if (event.status === "COMPLETED") return "COMPLETED";
  const diff = dayStartUtc(event.date) - dayStartUtc(now);
  if (diff > 0) return "UPCOMING";
  if (diff === 0) return "TODAY";
  return "PAST";
}
