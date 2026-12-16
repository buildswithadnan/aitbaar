import { requirePageEventAccess } from "@/lib/auth/authorization";
import { listParticipants } from "@/server/services/participant.service";
import { Badge, Button, ButtonLink, EmptyState, Input, Pagination, Select, TableWrap, td, th } from "@/components/ui";
import { ImportPanel } from "@/features/participants/import-panel";

export const metadata = { title: "Participants" };

export default async function ParticipantsPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ q?: string; filter?: string; page?: string }>;
}) {
  const { eventId } = await params;
  const sp = await searchParams;
  const user = await requirePageEventAccess(eventId);
  const page = Math.max(1, Number(sp.page) || 1);
  const filter = (["present", "absent", "complete", "partial"] as const).find((f) => f === sp.filter) ?? "all";
  const { items, total, pageSize, totalDays } = await listParticipants(user, eventId, { q: sp.q, filter, page });
  const multi = totalDays > 1;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <form className="flex min-w-64 max-w-md flex-1 gap-2" role="search">
          <Input name="q" defaultValue={sp.q} placeholder="Search name, email, organization" aria-label="Search participants" />
          <Select name="filter" defaultValue={filter} aria-label="Filter by attendance" className={multi ? "w-56" : "w-36"}>
            <option value="all">All</option>
            <option value="present">{multi ? "Attended at least one day" : "Present"}</option>
            <option value="absent">{multi ? "Attended no day" : "Absent"}</option>
            {multi && <option value="complete">Attended every day</option>}
            {multi && <option value="partial">Attended some days</option>}
          </Select>
          <Button type="submit" variant="secondary">Apply</Button>
        </form>
        <div className="flex gap-2">
          <ButtonLink variant="secondary" href={`/api/events/${eventId}/participants/export`} prefetch={false}>
            Export CSV
          </ButtonLink>
        </div>
      </div>

      <ImportPanel eventId={eventId} />

      {items.length === 0 ? (
        <EmptyState
          title={sp.q || filter !== "all" ? "No participants match your search or filter" : "No participants registered"}
          description={sp.q || filter !== "all" ? undefined : "Import a CSV with name and email columns to register participants for this event."}
        />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Email</th>
              <th className={th}>Organization</th>
              <th className={th}>Registration ID</th>
              <th className={th}>Attendance</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.id}>
                <td className={`${td} font-medium`}>{r.participant.name}</td>
                <td className={td}>{r.participant.email}</td>
                <td className={td}>{r.participant.organization ?? "—"}</td>
                <td className={`${td} font-mono text-xs`}>{r.registrationId}</td>
                <td className={td}>
                  {multi ? (
                    <Badge tone={r.daysAttended === totalDays ? "ok" : r.daysAttended > 0 ? "brand" : "neutral"}>
                      {r.daysAttended} of {totalDays} days
                    </Badge>
                  ) : (
                    <Badge tone={r.present ? "ok" : "neutral"}>{r.present ? "Present" : "Absent"}</Badge>
                  )}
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
        hrefFor={(p) =>
          `?page=${p}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}${filter !== "all" ? `&filter=${filter}` : ""}`
        }
      />
    </>
  );
}
