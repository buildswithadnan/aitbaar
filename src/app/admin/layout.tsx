import Link from "next/link";
import { CalendarDays, FileBadge2, History, ImageIcon, LayoutDashboard, UsersRound } from "lucide-react";
import { requirePageUser } from "@/lib/auth/authorization";
import { Badge, Brand } from "@/components/ui";
import { SignOutButton } from "@/features/auth/forms";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/events", label: "Events", icon: CalendarDays },
  { href: "/admin/templates", label: "Templates", icon: ImageIcon },
  { href: "/admin/certificates", label: "Certificates", icon: FileBadge2 },
  { href: "/admin/organizers", label: "Organizers", icon: UsersRound, adminOnly: true },
  { href: "/admin/audit-logs", label: "Audit logs", icon: History, adminOnly: true },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const items = NAV.filter((n) => !n.adminOnly || user.role === "ADMIN");
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="shrink-0 border-b border-line bg-surface md:w-60 md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-5 py-4 md:block">
          <Brand />
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0">
          {items.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap text-ink hover:bg-white"
            >
              <n.icon className="size-4 text-muted" aria-hidden />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden border-t border-line p-4 text-sm md:mt-8 md:block">
          <p className="truncate font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
          <div className="mt-2 mb-2">
            <Badge tone="brand">{user.role === "ADMIN" ? "Platform admin" : "Organizer"}</Badge>
          </div>
          <SignOutButton />
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
        <div className="mt-8 border-t border-line pt-4 md:hidden">
          <SignOutButton />
        </div>
      </main>
    </div>
  );
}
