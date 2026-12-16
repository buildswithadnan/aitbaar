import { requirePageEventAccess } from "@/lib/auth/authorization";
import { getAttendance } from "@/server/services/attendance.service";
import { getEvent } from "@/server/services/event.service";
import { attendanceUrl } from "@/lib/qr";
import {
  Badge, Button, ButtonLink, Card, EmptyState, formatDateTime, Input, Notice, Pagination, Select, StatCard, TableWrap, td, th,
} from "@/components/ui";
import { CopyButton } from "@/components/client";
import { AttendanceToggle, AutoRefresh, ManualToggle } from "@/features/attendance/controls";

export const metadata = { title: "Attendance" };

type Filter = "all" | "present" | "absent";

export default async function AttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ q?: string; filter?: string; page?: string }>;
}) {
  const { eventId } = await params;
  const sp = await searchParams;
  const user = await requirePageEventAccess(eventId);
  const filter: Filter = sp.filter === "present" || sp.filter === "absent" ? sp.filter : "all";
  const page = Math.max(1, Number(sp.page) || 1);

  const [event, att] = await Promise.all([
    getEvent(user, eventId),
    getAttendance(user, eventId, { q: sp.q, filter, page }),
  ]);
  const open = event.attendanceStatus === "OPEN";
  const canOpen = event.status === "PUBLISHED" || event.status === "ATTENDANCE_CLOSED" || event.status === "ONGOING";
  const url = attendanceUrl(event.attendanceToken);
  const qs = (p: number) =>
    `?page=${p}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}${filter !== "all" ? `&filter=${filter}` : ""}`;

  return (
    <div className="space-y-8">
      <AutoRefresh enabled={open} />
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Attendance link</h2>
            <p className="mt-1 text-sm text-muted">Share this link or QR code with participants. Only registered emails can check in.</p>
          </div>
          <div className="flex items-center gap-3">
            <Badge tone={open ? "ok" : "neutral"}>{open ? "Open" : "Closed"}</Badge>
            <AttendanceToggle eventId={eventId} open={open} canOpen={canOpen} />
          </div>
        </div>
        {!open && !canOpen && (
          <div className="mt-4">
            <Notice tone="warn">
              {event.status === "DRAFT"
                ? "Publish the event from the Overview tab before opening attendance."
                : "Attendance cannot be reopened for a completed event."}
            </Notice>
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-start gap-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/events/${eventId}/qr`}
            alt="QR code for the attendance link"
            width={160}
            height={160}
            className="rounded border border-line"
          />
          <div className="min-w-64 flex-1 space-y-3">
            <Input readOnly value={url} aria-label="Attendance URL" />
            <div className="flex flex-wrap gap-2">
              <CopyButton value={url} label="Copy link" />
              <ButtonLink variant="secondary" href={`/api/events/${eventId}/qr`} download={`attendance-${event.slug}.png`} prefetch={false}>
                Download QR
              </ButtonLink>
              <ButtonLink variant="secondary" href={url} target="_blank" rel="noreferrer">
                Open page
              </ButtonLink>
              <ButtonLink variant="secondary" href={`/organizer/events/${eventId}/checkin`}>
                Show on screen
              </ButtonLink>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Registered" value={att.stats.registered} />
        <StatCard label="Present" value={att.stats.present} />
        <StatCard label="Absent" value={att.stats.absent} />
        <StatCard label="Attendance rate" value={`${att.stats.attendanceRate}%`} />
      </div>

      <div>
        <form className="mb-4 flex flex-wrap gap-2" role="search">
          <Input name="q" defaultValue={sp.q} placeholder="Search participants" aria-label="Search participants" className="max-w-xs" />
          <Select name="filter" defaultValue={filter} aria-label="Filter by status" className="w-40">
            <option value="all">All</option>
            <option value="present">Present</option>
            <option value="absent">Absent</option>
          </Select>
          <Button type="submit" variant="secondary">Apply</Button>
          <ButtonLink variant="secondary" href={`/api/events/${eventId}/participants/export`} prefetch={false}>
            Export CSV
          </ButtonLink>
        </form>

        {att.items.length === 0 ? (
          <EmptyState title="No participants to show" description="Import registered participants on the Participants tab." />
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Name</th>
                <th className={th}>Email</th>
                <th className={th}>Organization</th>
                <th className={th}>Status</th>
                <th className={th}>Checked in</th>
                <th className={th}><span className="sr-only">Correction</span></th>
              </tr>
            </thead>
            <tbody>
              {att.items.map((p) => (
                <tr key={p.participantId}>
                  <td className={`${td} font-medium`}>{p.name}</td>
                  <td className={td}>{p.email}</td>
                  <td className={td}>{p.organization ?? "—"}</td>
                  <td className={td}>
                    <Badge tone={p.status === "PRESENT" ? "ok" : "neutral"}>{p.status === "PRESENT" ? "Present" : "Absent"}</Badge>
                  </td>
                  <td className={td}>{p.checkedInAt ? formatDateTime(p.checkedInAt) : "—"}</td>
                  <td className={`${td} text-right`}>
                    <ManualToggle eventId={eventId} participantId={p.participantId} present={p.status === "PRESENT"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
        <Pagination page={att.page} pageSize={att.pageSize} total={att.total} hrefFor={qs} />
      </div>
    </div>
  );
}
