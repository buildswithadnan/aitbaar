import Link from "next/link";
import { requirePageUser } from "@/lib/auth/authorization";
import { getDashboardSummary } from "@/server/services/event.service";
import { Badge, ButtonLink, EmptyState, PageHeader, StatCard, TableWrap, td, th } from "@/components/ui";
import { EventStatusBadge } from "@/features/events/status-badge";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboard() {
  const user = await requirePageUser();
  const s = await getDashboardSummary(user);
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Registration, attendance and certificates across your events."
        actions={<ButtonLink href="/admin/events/new">New event</ButtonLink>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Events" value={s.events} />
        <StatCard label="Participants" value={s.participants} hint="Registrations" />
        <StatCard label="Attendance" value={s.attendance} hint="Checked in" />
        <StatCard label="Certificates" value={s.certificates} />
      </div>

      <h2 className="mt-10 mb-3 text-lg font-semibold">Recent events</h2>
      {s.recent.length === 0 ? (
        <EmptyState
          title="No events yet"
          description="Create an event, import its registered participants, then open attendance."
          action={<ButtonLink href="/admin/events/new">Create your first event</ButtonLink>}
        />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Event</th>
              <th className={th}>Participants</th>
              <th className={th}>Present</th>
              <th className={th}>Eligible</th>
              <th className={th}>Certificates</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {s.recent.map((e) => (
              <tr key={e.id}>
                <td className={td}>
                  <Link href={`/admin/events/${e.id}`} className="font-medium text-brand underline">
                    {e.name}
                  </Link>
                </td>
                <td className={`${td} tabular-nums`}>{e._count.registrations}</td>
                <td className={`${td} tabular-nums`}>{e._count.attendances}</td>
                <td className={`${td} tabular-nums`}>
                  {e.certificateEnabled && e.certificateTemplateId ? e._count.attendances : 0}
                </td>
                <td className={`${td} tabular-nums`}>{e._count.certificates}</td>
                <td className={td}>
                  <EventStatusBadge status={e.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      <h2 className="mt-10 mb-3 text-lg font-semibold">Quick links</h2>
      <div className="flex flex-wrap gap-2">
        <ButtonLink variant="secondary" href="/admin/events">Events</ButtonLink>
        <ButtonLink variant="secondary" href="/admin/templates">Templates</ButtonLink>
        <ButtonLink variant="secondary" href="/admin/certificates">Certificates</ButtonLink>
        {user.role === "ADMIN" && (
          <ButtonLink variant="secondary" href="/admin/audit-logs">Audit logs</ButtonLink>
        )}
        <Badge>{user.role === "ADMIN" ? "Showing all events" : "Showing your events"}</Badge>
      </div>
    </>
  );
}
