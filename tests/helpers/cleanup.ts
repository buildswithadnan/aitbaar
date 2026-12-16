import { db } from "@/lib/db/client";

/**
 * Better Auth keys its rate-limit rows by "<ip>|<path>". Tests that call the auth API directly
 * have no client IP, so their rows are keyed to loopback or the all-zero IPv6 address. Real
 * users never have these addresses in production, so removing them only clears test counters.
 */
export async function clearTestAuthRateLimits(extraKeyFragments: string[] = []) {
  await db.rateLimit.deleteMany({
    where: {
      OR: [
        { key: { startsWith: "127.0.0.1|" } },
        { key: { startsWith: "::1|" } },
        { key: { startsWith: "0000:0000:0000:0000:0000:0000:0000:0000|" } },
        ...extraKeyFragments.map((f) => ({ key: { contains: f } })),
      ],
    },
  });
}
