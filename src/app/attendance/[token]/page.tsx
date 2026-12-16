import { PublicShell } from "@/components/public-shell";
import { Card, formatDate, Notice } from "@/components/ui";
import { CheckInForm } from "@/features/attendance/check-in-form";
import { getEventForAttendance } from "@/server/services/attendance.service";

export const metadata = { title: "Mark attendance", robots: { index: false } };

export default async function AttendancePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const event = await getEventForAttendance(token);

  return (
    <PublicShell header="minimal" footer="minimal">
      <Card className="p-5 sm:p-6">
        {!event ? (
          <Notice tone="bad">Invalid attendance link.</Notice>
        ) : (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">{event.name}</h1>
            <p className="mt-1 text-sm text-muted">
              {formatDate(event.date)}
              {event.location ? ` · ${event.location}` : ""}
            </p>
            <div className="mt-6">
              {event.attendanceStatus === "OPEN" ? (
                <CheckInForm token={token} />
              ) : (
                <Notice tone="warn">Attendance is currently closed.</Notice>
              )}
            </div>
          </>
        )}
      </Card>
    </PublicShell>
  );
}
