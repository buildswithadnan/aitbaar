import { db } from "@/lib/db/client";
import { assertAdmin, type Actor } from "@/lib/auth/access";
import type { Prisma } from "@/generated/prisma/client";

/** Platform-wide numbers for the platform administrator. */
export async function getPlatformSummary(actor: Actor) {
  assertAdmin(actor);
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [organizers, newOrganizers, recent] = await Promise.all([
    db.user.count({ where: { role: "HOST" } }),
    db.user.count({ where: { role: "HOST", createdAt: { gte: since } } }),
    db.user.findMany({
      where: { role: "HOST" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, email: true, createdAt: true, _count: { select: { events: true } } },
    }),
  ]);
  return { organizers, newOrganizers, recent };
}

export async function listOrganizers(actor: Actor, opts: { q?: string; page?: number; pageSize?: number } = {}) {
  assertAdmin(actor);
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.UserWhereInput = {
    role: "HOST",
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q.toLowerCase() } }] } : {}),
  };
  const [total, items] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        createdAt: true,
        _count: { select: { events: true, templates: true } },
      },
    }),
  ]);
  // Certificates issued across each organizer's events.
  const grouped = await db.certificate.groupBy({
    by: ["eventId"],
    where: { event: { createdById: { in: items.map((i) => i.id) } } },
    _count: { _all: true },
  });
  const events = await db.event.findMany({
    where: { id: { in: grouped.map((g) => g.eventId) } },
    select: { id: true, createdById: true },
  });
  const ownerByEvent = new Map(events.map((e) => [e.id, e.createdById]));
  const certsByOwner = new Map<string, number>();
  for (const g of grouped) {
    const owner = ownerByEvent.get(g.eventId);
    if (owner) certsByOwner.set(owner, (certsByOwner.get(owner) ?? 0) + g._count._all);
  }
  return {
    total,
    page,
    pageSize,
    items: items.map((i) => ({ ...i, certificates: certsByOwner.get(i.id) ?? 0 })),
  };
}
