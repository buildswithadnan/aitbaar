import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  FileBadge2,
  ImageIcon,
  QrCode,
  Radio,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import { requirePageUser } from "@/lib/auth/authorization";
import { getDashboardSummary } from "@/server/services/event.service";
import { getPlatformSummary } from "@/server/services/organizer.service";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  formatDate,
  PageHeader,
  StatCard,
  TableWrap,
  td,
  th,
} from "@/components/ui";
import { EventStatusBadge } from "@/features/events/status-badge";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboard() {
  const user = await requirePageUser();
  const isAdmin = user.role === "ADMIN";
  const [s, platform] = await Promise.all([
    getDashboardSummary(user),
    isAdmin ? getPlatformSummary(user) : Promise.resolve(null),
  ]);

  const steps = [
    { done: s.events > 0, icon: CalendarDays, title: "Create an event", text: "Name, date and location.", href: "/admin/events/new", cta: "New event" },
    { done: s.participants > 0, icon: Upload, title: "Import registered participants", text: "Upload a CSV of names and emails.", href: "/admin/events", cta: "Open events" },
    { done: s.templates > 0, icon: ImageIcon, title: "Design a certificate", text: "Upload a background and place the name.", href: "/admin/templates/new", cta: "New template" },
    { done: s.attendance > 0, icon: QrCode, title: "Record attendance", text: "Share the check-in link or QR code.", href: "/admin/events", cta: "Open events" },
    { done: s.certificates > 0, icon: FileBadge2, title: "Participants get certificates", text: "Eligible attendees generate their own.", href: "/certificates", cta: "Participant portal" },
  ];
  const completed = steps.filter((x) => x.done).length;

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description={
          isAdmin
            ? "Platform overview. You can see every organizer's events and certificates."
            : "Your events, attendance and certificates in one place."
        }
        actions={<ButtonLink href="/admin/events/new">New event</ButtonLink>}
      />

      {isAdmin && platform && (
        <section aria-labelledby="platform-heading" className="mb-10">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="platform-heading" className="text-lg font-semibold">Platform</h2>
            <Link href="/admin/organizers" className="inline-flex items-center gap-1 text-sm font-medium text-brand underline">
              All organizers <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Organizers" value={platform.organizers} icon={<Users />} />
            <StatCard label="New (30 days)" value={platform.newOrganizers} icon={<UserCheck />} />
            <StatCard label="Events" value={s.events} icon={<CalendarDays />} hint="All organizers" />
            <StatCard label="Certificates" value={s.certificates} icon={<FileBadge2 />} hint="All organizers" />
          </div>
          {platform.recent.length > 0 && (
            <div className="mt-4">
              <TableWrap>
                <thead>
                  <tr>
                    <th className={th}>Recent organizers</th>
                    <th className={th}>Email</th>
                    <th className={th}>Joined</th>
                    <th className={th}>Events</th>
                  </tr>
                </thead>
                <tbody>
                  {platform.recent.map((o) => (
                    <tr key={o.id}>
                      <td className={`${td} font-medium`}>{o.name}</td>
                      <td className={td}>{o.email}</td>
                      <td className={td}>{formatDate(o.createdAt)}</td>
                      <td className={`${td} tabular-nums`}>{o._count.events}</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="overview-heading">
        <h2 id="overview-heading" className="mb-3 text-lg font-semibold">
          {isAdmin ? "All events" : "Your events"}
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Events" value={s.events} icon={<CalendarDays />} />
          <StatCard label="Registered" value={s.participants} icon={<Users />} hint="Registrations" />
          <StatCard label="Present" value={s.attendance} icon={<UserCheck />} hint="Checked in" />
          <StatCard label="Certificates" value={s.certificates} icon={<FileBadge2 />} />
        </div>
      </section>

      {s.live.length > 0 && (
        <section aria-labelledby="live-heading" className="mt-10">
          <h2 id="live-heading" className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <Radio className="size-5 text-ok" aria-hidden /> Attendance open now
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {s.live.map((e) => (
              <Card key={e.id} className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{e.name}</p>
                  <p className="text-sm text-muted">
                    {e._count.attendances} of {e._count.registrations} checked in
                  </p>
                </div>
                <ButtonLink variant="secondary" href={`/admin/events/${e.id}/attendance`}>
                  Manage
                </ButtonLink>
              </Card>
            ))}
          </div>
        </section>
      )}

      {completed < steps.length && (
        <section aria-labelledby="start-heading" className="mt-10">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="start-heading" className="text-lg font-semibold">Getting started</h2>
            <span className="text-sm text-muted">{completed} of {steps.length} done</span>
          </div>
          <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {steps.map((step) => (
              <li key={step.title}>
                <Card className={`flex h-full flex-col gap-3 p-4 ${step.done ? "bg-surface" : ""}`}>
                  <div className="flex items-start gap-3">
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-md ${
                        step.done ? "bg-ok-soft text-ok" : "bg-brand-soft text-brand"
                      }`}
                    >
                      {step.done ? <Check className="size-5" aria-hidden /> : <step.icon className="size-5" aria-hidden />}
                    </span>
                    <div>
                      <p className="font-semibold">{step.title}</p>
                      <p className="text-sm text-muted">{step.text}</p>
                    </div>
                  </div>
                  {!step.done && (
                    <Link href={step.href} className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-brand underline">
                      {step.cta} <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  )}
                </Card>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="recent-heading" className="mt-10">
        <h2 id="recent-heading" className="mb-3 text-lg font-semibold">Recent events</h2>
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
      </section>

      <div className="mt-10 flex flex-wrap items-center gap-2">
        <ButtonLink variant="secondary" href="/admin/events">Events</ButtonLink>
        <ButtonLink variant="secondary" href="/admin/templates">Templates</ButtonLink>
        <ButtonLink variant="secondary" href="/admin/certificates">Certificates</ButtonLink>
        {isAdmin && <ButtonLink variant="secondary" href="/admin/audit-logs">Audit logs</ButtonLink>}
        <Badge>{isAdmin ? "Platform admin" : "Organizer"}</Badge>
      </div>
    </>
  );
}
