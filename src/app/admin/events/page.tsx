import Link from "next/link";
import { requirePageUser } from "@/lib/auth/authorization";
import { listEvents } from "@/server/services/event.service";
import { ButtonLink, EmptyState, formatDate, Input, PageHeader, Pagination, TableWrap, td, th, Button } from "@/components/ui";
import { EventStatusBadge } from "@/features/events/status-badge";

export const metadata = { title: "Events" };

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { events, total, pageSize } = await listEvents(user, { page, q: sp.q });

  return (
    <>
      <PageHeader
        title="Events"
        actions={<ButtonLink href="/admin/events/new">New event</ButtonLink>}
        description="Every event with its registration, attendance and certificate counts."
      />
      <form className="mb-4 flex max-w-md gap-2" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Search events" aria-label="Search events" />
        <Button type="submit" variant="secondary">Search</Button>
      </form>
      {events.length === 0 ? (
        <EmptyState
          title={sp.q ? "No events match your search" : "No events yet"}
          action={!sp.q ? <ButtonLink href="/admin/events/new">Create an event</ButtonLink> : undefined}
        />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Event</th>
              <th className={th}>Date</th>
              <th className={th}>Registered</th>
              <th className={th}>Present</th>
              <th className={th}>Certificates</th>
              <th className={th}>Status</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id}>
                <td className={td}>
                  <Link href={`/admin/events/${e.id}`} className="font-medium text-brand underline">
                    {e.name}
                  </Link>
                </td>
                <td className={td}>{formatDate(e.date)}</td>
                <td className={`${td} tabular-nums`}>{e._count.registrations}</td>
                <td className={`${td} tabular-nums`}>{e._count.attendances}</td>
                <td className={`${td} tabular-nums`}>{e._count.certificates}</td>
                <td className={td}>
                  <EventStatusBadge status={e.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        hrefFor={(p) => `/admin/events?page=${p}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
      />
    </>
  );
}
