import { PublicShell } from "@/components/public-shell";
import { Badge, Card, formatDate, Notice } from "@/components/ui";
import { CheckInForm } from "@/features/attendance/check-in-form";
import { dayOfTotal } from "@/lib/events/schedule";
import { getEventForAttendance } from "@/server/services/attendance.service";

export const metadata = { title: "Mark attendance", robots: { index: false } };

export default async function AttendancePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const event = await getEventForAttendance(token);
  const multi = (event?.totalDays ?? 1) > 1;
  const dayText = event?.day ? [dayOfTotal(event.day.dayNumber, event.totalDays), event.day.label].filter(Boolean).join(" · ") : "";

  return (
    <PublicShell header="minimal" footer="minimal">
      <Card className="p-5 sm:p-6">
        {!event ? (
          <Notice tone="bad">Invalid attendance link.</Notice>
        ) : (
          <>
            {multi && dayText && <Badge tone="brand">{dayText}</Badge>}
            <h1 className={`${multi && dayText ? "mt-3 " : ""}text-2xl font-semibold tracking-tight`}>{event.name}</h1>
            <p className="mt-1 text-sm text-muted">
              {formatDate(event.date)}
              {event.location ? ` · ${event.location}` : ""}
            </p>
            <div className="mt-6">
              {event.attendanceStatus === "OPEN" ? (
                <CheckInForm token={token} />
              ) : (
                <Notice tone="warn">
                  Attendance is currently closed.
                  {multi && !event.day ? " Check-in opens for one day at a time. Ask the organizer which day is open." : ""}
                </Notice>
              )}
            </div>
          </>
        )}
      </Card>
    </PublicShell>
  );
}
