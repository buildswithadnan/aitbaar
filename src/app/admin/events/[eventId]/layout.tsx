import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEvent } from "@/server/services/event.service";
import { formatDate } from "@/components/ui";
import { EventStatusBadge } from "@/features/events/status-badge";
import { EventTabs } from "@/features/events/tabs";

export default async function EventLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const event = await getEvent(user, eventId).catch(() => null);
  if (!event) notFound();
  return (
    <>
      <div className="mb-4">
        <Link href="/admin/events" className="text-sm text-muted underline">
          All events
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{event.name}</h1>
          <EventStatusBadge status={event.status} />
        </div>
        <p className="mt-1 text-sm text-muted">
          {formatDate(event.date)}
          {event.location ? ` · ${event.location}` : ""}
        </p>
      </div>
      <EventTabs eventId={eventId} />
      <div className="pt-6">{children}</div>
    </>
  );
}
