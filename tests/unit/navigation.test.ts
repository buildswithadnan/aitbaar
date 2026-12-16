import { describe, expect, it } from "vitest";
import { getSiteNav, type SiteNavInput } from "@/components/site/nav-model";
import { getAdminNav, isNavActive, ROLE_LABEL } from "@/features/admin/nav-model";

const base: SiteNavInput = { signedInStaff: false, hasParticipantSession: false, registrationOpen: true, landing: false };
const labels = (xs: { label: string }[]) => xs.map((x) => x.label);

describe("public header navigation", () => {
  it("anonymous visitors see sign-in and sign-up", () => {
    const { actions } = getSiteNav(base);
    expect(labels(actions)).toEqual(["Sign in", "Create organizer account"]);
    expect(actions.find((a) => a.primary)?.href).toBe("/auth/register");
  });

  it("hides sign-up when registration is closed", () => {
    const { actions } = getSiteNav({ ...base, registrationOpen: false });
    expect(labels(actions)).toEqual(["Sign in"]);
  });

  it("signed-in staff see the dashboard instead of sign-in and sign-up, even if registration is closed", () => {
    for (const registrationOpen of [true, false]) {
      const { actions } = getSiteNav({ ...base, signedInStaff: true, registrationOpen });
      expect(actions).toEqual([{ href: "/admin", label: "Dashboard", primary: true }]);
    }
  });

  it("a verified participant sees 'My certificates'", () => {
    expect(labels(getSiteNav(base).links)).toContain("Get my certificate");
    const { links } = getSiteNav({ ...base, hasParticipantSession: true });
    expect(labels(links)).toContain("My certificates");
    expect(labels(links)).not.toContain("Get my certificate");
    expect(links.find((l) => l.label === "My certificates")?.href).toBe("/certificates");
  });

  it("the landing page links to its sections; other pages link to the portal and verification", () => {
    expect(getSiteNav({ ...base, landing: true }).links.map((l) => l.href)).toEqual([
      "#how-it-works",
      "#features",
      "#verification",
      "/certificates",
    ]);
    expect(getSiteNav(base).links.map((l) => l.href)).toEqual(["/certificates", "/verify"]);
  });
});

describe("admin sidebar navigation", () => {
  it("organizers get their own pages only", () => {
    const hrefs = getAdminNav("HOST").map((i) => i.href);
    expect(hrefs).toEqual(["/admin", "/admin/events", "/admin/templates", "/admin/certificates"]);
    expect(hrefs).not.toContain("/admin/organizers");
    expect(hrefs).not.toContain("/admin/audit-logs");
  });

  it("the platform admin also gets organizers and audit logs", () => {
    const hrefs = getAdminNav("ADMIN").map((i) => i.href);
    expect(hrefs).toEqual([
      "/admin",
      "/admin/events",
      "/admin/templates",
      "/admin/certificates",
      "/admin/organizers",
      "/admin/audit-logs",
    ]);
  });

  it("labels roles for display", () => {
    expect(ROLE_LABEL).toEqual({ ADMIN: "Platform admin", HOST: "Organizer" });
  });

  it("marks exactly the right entry active", () => {
    expect(isNavActive("/admin", "/admin")).toBe(true);
    expect(isNavActive("/admin", "/admin/events")).toBe(false);
    expect(isNavActive("/admin/events", "/admin/events")).toBe(true);
    expect(isNavActive("/admin/events", "/admin/events/abc/attendance")).toBe(true);
    expect(isNavActive("/admin/events", "/admin/events-archive")).toBe(false);
    expect(isNavActive("/admin/templates", "/admin/events/abc")).toBe(false);
    for (const path of ["/admin/events/abc/settings", "/admin/templates/new", "/admin"]) {
      const active = getAdminNav("ADMIN").filter((i) => isNavActive(i.href, path));
      expect(active, path).toHaveLength(1);
    }
  });
});
