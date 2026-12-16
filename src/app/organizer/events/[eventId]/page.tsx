import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEventWithStats } from "@/server/services/event.service";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { Card, formatDate, StatCard } from "@/components/ui";
import { EventStatusBadge } from "@/features/events/status-badge";
import { EventStatusControls } from "@/features/events/status-controls";
import { ShareLinks } from "@/features/events/share-links";

export default async function EventOverviewPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const [{ event, stats }, profile] = await Promise.all([getEventWithStats(user, eventId), ensureOrganizerProfile(user)]);
  return (
    <div className="space-y-8">
      <ShareLinks
        eventId={event.id}
        eventSlug={event.slug}
        attendanceToken={event.attendanceToken}
        organizerSlug={profile.slug}
        status={event.status}
        attendanceOpen={event.attendanceStatus === "OPEN"}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Registered" value={stats.registered} />
        <StatCard label="Present" value={stats.present} hint={`${stats.attendanceRate}% attendance`} />
        <StatCard label="Eligible" value={stats.eligible} hint={stats.eligible === 0 && stats.present > 0 ? "Enable certificates" : undefined} />
        <StatCard label="Certificates" value={stats.certificates} />
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-base font-semibold">Event information</h2>
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Date</dt>
            <dd>{formatDate(event.date)}</dd>
          </div>
          <div>
            <dt className="text-muted">Time</dt>
            <dd>{event.startTime ? `${event.startTime}${event.endTime ? ` – ${event.endTime}` : ""}` : "Not set"}</dd>
          </div>
          <div>
            <dt className="text-muted">Location</dt>
            <dd>{event.location ?? "Not set"}</dd>
          </div>
          <div>
            <dt className="text-muted">Status</dt>
            <dd>
              <EventStatusBadge status={event.status} />
            </dd>
          </div>
          {event.description && (
            <div className="sm:col-span-2">
              <dt className="text-muted">Description</dt>
              <dd className="whitespace-pre-line">{event.description}</dd>
            </div>
          )}
        </dl>
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-base font-semibold">Workflow</h2>
        <p className="mb-4 text-sm text-muted">
          Registration is not attendance. Participants become eligible for a certificate only after their attendance is recorded.
        </p>
        <EventStatusControls eventId={eventId} status={event.status} />
      </Card>
    </div>
  );
}
