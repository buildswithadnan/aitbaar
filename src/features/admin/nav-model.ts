import type { Role } from "@/generated/prisma/client";

export type AdminIcon = "dashboard" | "events" | "templates" | "certificates" | "organizers" | "audit";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: AdminIcon;
}

const ORGANIZER_ITEMS: AdminNavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/events", label: "Events", icon: "events" },
  { href: "/admin/templates", label: "Templates", icon: "templates" },
  { href: "/admin/certificates", label: "Certificates", icon: "certificates" },
];

const PLATFORM_ITEMS: AdminNavItem[] = [
  { href: "/admin/organizers", label: "Organizers", icon: "organizers" },
  { href: "/admin/audit-logs", label: "Audit logs", icon: "audit" },
];

/** Sidebar entries for a role. Platform-only pages are listed for ADMIN only. */
export function getAdminNav(role: Role): AdminNavItem[] {
  return role === "ADMIN" ? [...ORGANIZER_ITEMS, ...PLATFORM_ITEMS] : ORGANIZER_ITEMS;
}

/** Dashboard matches exactly; every other entry matches its whole subtree. */
export function isNavActive(href: string, pathname: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

export const ROLE_LABEL: Record<Role, string> = { ADMIN: "Platform admin", HOST: "Organizer" };
