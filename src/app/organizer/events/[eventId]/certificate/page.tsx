import Link from "next/link";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEventWithStats } from "@/server/services/event.service";
import { listTemplates } from "@/server/services/template.service";
import { Badge, ButtonLink, Card, EmptyState, StatCard } from "@/components/ui";
import { CertificateSettingsForm } from "@/features/events/certificate-settings-form";

export const metadata = { title: "Certificate" };

export default async function EventCertificatePage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const [{ event, stats }, templates] = await Promise.all([getEventWithStats(user, eventId), listTemplates(user)]);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Eligible" value={stats.eligible} hint="Registered and present" />
        <StatCard label="Generated" value={stats.certificates} />
        <StatCard label="Not yet generated" value={Math.max(0, stats.eligible - stats.certificates)} />
      </div>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Certificate settings</h2>
          <Badge tone={event.certificateEnabled ? "ok" : "neutral"}>{event.certificateEnabled ? "Enabled" : "Disabled"}</Badge>
        </div>
        {templates.length === 0 ? (
          <EmptyState
            title="No certificate templates"
            description="Create a template with a background image and a positioned name field, then select it here."
            action={<ButtonLink href="/organizer/templates/new">Create a template</ButtonLink>}
          />
        ) : (
          <CertificateSettingsForm
            eventId={eventId}
            enabled={event.certificateEnabled}
            templateId={event.certificateTemplateId}
            templates={templates.map((t) => ({ id: t.id, name: t.name }))}
          />
        )}
      </Card>

      {event.certificateTemplate && (
        <Card className="p-5">
          <h2 className="mb-2 text-base font-semibold">Template</h2>
          <p className="text-sm text-muted">
            Using <span className="font-medium text-ink">{event.certificateTemplate.name}</span>. Open the template to adjust the
            layout and preview long names.
          </p>
          <div className="mt-3 flex gap-2">
            <ButtonLink variant="secondary" href={`/organizer/templates/${event.certificateTemplate.id}`}>Edit template</ButtonLink>
            <ButtonLink variant="secondary" href={`/organizer/certificates?event=${eventId}`}>View issued certificates</ButtonLink>
          </div>
        </Card>
      )}
      <p className="text-sm text-muted">
        Participants generate their own certificate at <Link href="/certificates" className="font-medium text-brand underline">/certificates</Link>. Certificates are not bulk-generated.
      </p>
    </div>
  );
}
