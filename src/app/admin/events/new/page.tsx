import { requirePageUser } from "@/lib/auth/authorization";
import { PageHeader } from "@/components/ui";
import { EventForm } from "@/features/events/event-form";
import { createEventAction } from "@/features/events/actions";

export const metadata = { title: "New event" };

export default async function NewEventPage() {
  await requirePageUser();
  return (
    <>
      <PageHeader title="New event" description="Details can be edited later in Settings." />
      <EventForm action={createEventAction} submitLabel="Create event" />
    </>
  );
}
