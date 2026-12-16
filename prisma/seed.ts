/**
 * DEVELOPMENT seed only. Refuses to run in production.
 * Passwords are random and printed once (or taken from SEED_PASSWORD); nothing is hard-coded.
 */
import { createPrisma, randomPassword, upsertCredentialUser } from "./lib";

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production. Use `npm run admin:create`.");
  const prisma = createPrisma();
  try {
    const password = process.env.SEED_PASSWORD || randomPassword();
    const admin = await upsertCredentialUser(prisma, { name: "Dev Admin", email: "admin@aitbaar.test", password, role: "ADMIN" });
    const host = await upsertCredentialUser(prisma, { name: "Dev Host", email: "host@aitbaar.test", password, role: "HOST" });

    // The organizer's public page, so the sample event has a working public URL.
    const profile = await prisma.organizerProfile.upsert({
      where: { userId: host.id },
      update: {},
      create: {
        userId: host.id,
        slug: "dev-host",
        displayName: "Dev Host",
        bio: "Sample organizer created by the development seed.",
        location: "Karachi",
      },
    });

    const event = await prisma.event.upsert({
      where: { slug: "hack-day-2026" },
      update: {},
      create: {
        name: "Hack Day 2026",
        slug: "hack-day-2026",
        description: "Sample event created by the development seed.",
        date: new Date("2026-10-24T00:00:00Z"),
        startTime: "09:00",
        endTime: "17:00",
        location: "Karachi",
        status: "PUBLISHED",
        attendanceToken: "devSeedToken01",
        certificateCode: "HKD",
        createdById: host.id,
      },
    });

    const people = [
      { name: "Ali Khan", email: "ali.khan@example.com", organization: "Zeppelin Labs" },
      { name: "Sara Ahmed", email: "sara.ahmed@example.com", organization: "Zeppelin Labs" },
      { name: "Muhammad Adnan Sultan", email: "adnan@example.com", organization: "Zeppelin Labs" },
    ];
    for (const [i, p] of people.entries()) {
      const participant = await prisma.participant.upsert({ where: { email: p.email }, update: {}, create: p });
      await prisma.registration.upsert({
        where: { eventId_participantId: { eventId: event.id, participantId: participant.id } },
        update: {},
        create: { eventId: event.id, participantId: participant.id, registrationId: `REG-${1001 + i}` },
      });
      if (i < 2) {
        await prisma.attendance.upsert({
          where: { eventId_participantId: { eventId: event.id, participantId: participant.id } },
          update: {},
          create: { eventId: event.id, participantId: participant.id, status: "PRESENT" },
        });
      }
    }

    console.log("Seed complete.");
    console.log(`  Admin: ${admin.email}`);
    console.log(`  Host:  ${host.email}`);
    console.log(`  Public pages: /o/${profile.slug} and /o/${profile.slug}/${event.slug}`);
    console.log("  Dashboards: /organizer (host) and /admin (admin)");
    console.log(`  Password (dev only): ${password}`);
    console.log("  Ali and Sara are marked present; Muhammad is registered but absent.");
    console.log("  Upload a template in the app to enable certificate generation.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
