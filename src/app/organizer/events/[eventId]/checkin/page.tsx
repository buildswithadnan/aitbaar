import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getEventWithStats } from "@/server/services/event.service";
import { attendanceUrl } from "@/lib/qr";
import { Badge, Notice } from "@/components/ui";
import { CopyButton } from "@/components/client";
import { AttendanceToggle, AutoRefresh } from "@/features/attendance/controls";

export const metadata = { title: "Check-in screen" };

/** Large QR code and link for a projector or a printed sign at the venue. */
export default async function CheckInScreenPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await requirePageEventAccess(eventId);
  const { event, stats } = await getEventWithStats(user, eventId);
  const open = event.attendanceStatus === "OPEN";
  const canOpen = event.status === "PUBLISHED" || event.status === "ATTENDANCE_CLOSED" || event.status === "ONGOING";
  const url = attendanceUrl(event.attendanceToken);

  return (
    <div className="mx-auto max-w-2xl text-center">
      <AutoRefresh enabled={open} intervalMs={5000} />
      <div className="mb-4 flex items-center justify-between gap-3 text-left">
        <Link href={`/organizer/events/${eventId}/attendance`} className="inline-flex min-h-8 items-center gap-1 text-sm text-muted hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden /> Attendance
        </Link>
        <div className="flex items-center gap-3">
          <Badge tone={open ? "ok" : "neutral"}>{open ? "Check-in open" : "Check-in closed"}</Badge>
          <AttendanceToggle eventId={eventId} open={open} canOpen={canOpen} />
        </div>
      </div>

      <h2 className="text-3xl font-semibold tracking-tight">Scan to check in</h2>
      <p className="mt-1 text-lg text-muted">{event.name}</p>

      {!open && (
        <div className="mx-auto mt-6 max-w-md text-left">
          <Notice tone="warn">
            {canOpen ? "Check-in is closed. Open it to let attendees mark themselves present." : "Check-in is not available for this event right now."}
          </Notice>
        </div>
      )}

      <div className={`mx-auto mt-6 w-fit rounded-lg border border-line bg-white p-4 ${open ? "" : "opacity-40"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/events/${eventId}/qr`} alt={`QR code to check in to ${event.name}`} width={360} height={360} className="size-[min(78vw,360px)]" />
      </div>

      <p className="mt-5 text-sm text-muted">Or open this link and enter the email you registered with:</p>
      <p className="mt-1 text-lg font-medium break-all">{url}</p>
      <div className="mt-3 flex justify-center">
        <CopyButton value={url} label="Copy link" />
      </div>

      <p className="mt-8 text-2xl font-semibold tabular-nums">
        {stats.present} <span className="text-muted">of</span> {stats.registered}
      </p>
      <p className="text-sm text-muted">checked in</p>
    </div>
  );
}
