import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { Badge, Card, formatDate } from "@/components/ui";
import { eventPublicPath } from "@/lib/qr";
import { PUBLIC_PHASE_LABEL, publicEventPhase, type PublicEventPhase } from "@/lib/public-pages";
import type { AttendanceState, EventStatus } from "@/generated/prisma/client";

const PHASE_TONE: Record<PublicEventPhase, "ok" | "brand" | "neutral"> = {
  CHECKIN_OPEN: "ok",
  TODAY: "brand",
  UPCOMING: "brand",
  COMPLETED: "neutral",
  PAST: "neutral",
};

export function PhaseBadge({ event }: { event: { date: Date; status: EventStatus; attendanceStatus: AttendanceState } }) {
  const phase = publicEventPhase(event);
  return <Badge tone={PHASE_TONE[phase]}>{PUBLIC_PHASE_LABEL[phase]}</Badge>;
}

export function PublicEventCard({
  organizerSlug,
  event,
}: {
  organizerSlug: string;
  event: {
    slug: string;
    name: string;
    date: Date;
    location: string | null;
    status: EventStatus;
    attendanceStatus: AttendanceState;
  };
}) {
  return (
    <Card className="p-4 transition-colors hover:border-brand sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg font-semibold">
          <Link href={eventPublicPath(organizerSlug, event.slug)} className="text-brand underline">
            {event.name}
          </Link>
        </h3>
        <PhaseBadge event={event} />
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-4" aria-hidden /> {formatDate(event.date)}
        </span>
        {event.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden /> {event.location}
          </span>
        )}
      </p>
    </Card>
  );
}
