import Link from "next/link";
import { Badge, Card, formatDate } from "@/components/ui";
import { DownloadLink, GenerateButton } from "./portal-client";
import type { EventCertificateState } from "@/server/services/certificate.service";

export function EventCertificateCard({
  item,
  detailed = false,
}: {
  item: { eventId: string; eventName: string; eventDate: Date; state: EventCertificateState; certificateId: string | null };
  detailed?: boolean;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">
            {detailed ? item.eventName : (
              <Link href={`/certificates/${item.eventId}`} className="hover:underline">{item.eventName}</Link>
            )}
          </h2>
          <p className="text-sm text-muted">{formatDate(item.eventDate)}</p>
        </div>
        {item.state !== "ABSENT" && <Badge tone="ok">Attended</Badge>}
      </div>

      <div className="mt-4">
        {item.state === "ABSENT" && (
          <p className="text-sm text-muted">You were registered for this event, but attendance was not recorded.</p>
        )}
        {item.state === "NOT_AVAILABLE" && (
          <p className="text-sm text-muted">Your attendance is recorded. Certificates are not available for this event yet.</p>
        )}
        {item.state === "AVAILABLE" && <GenerateButton eventId={item.eventId} />}
        {item.state === "GENERATED" && item.certificateId && (
          <div className="space-y-3">
            <p className="text-sm">
              Certificate ID: <span className="font-mono">{item.certificateId}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <DownloadLink certificateId={item.certificateId} />
              <Link href={`/verify/${item.certificateId}`} className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-brand underline">
                Public verification page
              </Link>
            </div>
          </div>
        )}
        {item.state === "REVOKED" && <Badge tone="bad">Certificate revoked</Badge>}
      </div>
    </Card>
  );
}
