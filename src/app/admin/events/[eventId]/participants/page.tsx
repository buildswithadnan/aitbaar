import { requirePageEventAccess } from "@/lib/auth/authorization";
import { listParticipants } from "@/server/services/participant.service";
import { Button, ButtonLink, EmptyState, Input, Pagination, TableWrap, td, th } from "@/components/ui";
import { ImportPanel } from "@/features/participants/import-panel";

export const metadata = { title: "Participants" };

export default async function ParticipantsPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { eventId } = await params;
  const sp = await searchParams;
  const user = await requirePageEventAccess(eventId);
  const page = Math.max(1, Number(sp.page) || 1);
  const { items, total, pageSize } = await listParticipants(user, eventId, { q: sp.q, page });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <form className="flex min-w-64 max-w-md flex-1 gap-2" role="search">
          <Input name="q" defaultValue={sp.q} placeholder="Search name, email, organization" aria-label="Search participants" />
          <Button type="submit" variant="secondary">Search</Button>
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
          title={sp.q ? "No participants match your search" : "No participants registered"}
          description={sp.q ? undefined : "Import a CSV with name and email columns to register participants for this event."}
        />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Email</th>
              <th className={th}>Organization</th>
              <th className={th}>Registration ID</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.id}>
                <td className={`${td} font-medium`}>{r.participant.name}</td>
                <td className={td}>{r.participant.email}</td>
                <td className={td}>{r.participant.organization ?? "—"}</td>
                <td className={`${td} font-mono text-xs`}>{r.registrationId}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        hrefFor={(p) => `?page=${p}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
      />
    </>
  );
}
