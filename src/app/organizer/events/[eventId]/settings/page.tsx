import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEvent } from "@/server/services/event.service";
import { Card } from "@/components/ui";
import { EventForm } from "@/features/events/event-form";
import { updateEventAction } from "@/features/events/actions";

export const metadata = { title: "Event settings" };

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default async function EventSettingsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const event = await getEvent(user, eventId);
  return (
    <div className="space-y-8">
      <Card className="p-5">
        <h2 className="mb-4 text-base font-semibold">Event information</h2>
        <EventForm
          action={updateEventAction.bind(null, eventId)}
          submitLabel="Save changes"
          initial={{
            name: event.name,
            description: event.description ?? "",
            date: iso(event.date),
            startTime: event.startTime ?? "",
            endTime: event.endTime ?? "",
            location: event.location ?? "",
            certificateCode: event.certificateCode,
          }}
        />
      </Card>
      <Card className="p-5 text-sm text-muted">
        <h2 className="mb-2 text-base font-semibold text-ink">Attendance and certificates</h2>
        <p>
          Open and close attendance from the Attendance tab. Choose a template and enable self-service certificates from the
          Certificate tab. Status changes follow a fixed workflow, so an event cannot skip steps.
        </p>
      </Card>
    </div>
  );
}
