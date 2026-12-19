import { headers } from "next/headers";
import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";

export interface RateLimitRule {
  /** Namespace, e.g. "attendance". */
  name: string;
  limit: number;
  windowSeconds: number;
}

export const RATE_LIMITS = {
  attendance: { name: "attendance", limit: 10, windowSeconds: 60 },
  attendanceEmail: { name: "attendance-email", limit: 5, windowSeconds: 300 },
  otpRequest: { name: "otp-request", limit: 5, windowSeconds: 900 },
  otpVerify: { name: "otp-verify", limit: 10, windowSeconds: 900 },
  certificateGenerate: { name: "certificate-generate", limit: 10, windowSeconds: 600 },
  verify: { name: "verify", limit: 60, windowSeconds: 60 },
  login: { name: "login", limit: 10, windowSeconds: 600 },
  registration: { name: "registration", limit: 10, windowSeconds: 600 },
  registrationEmail: { name: "registration-email", limit: 5, windowSeconds: 600 },
  registrationCancel: { name: "registration-cancel", limit: 10, windowSeconds: 600 },
} satisfies Record<string, RateLimitRule>;

/**
 * Database-backed fixed-window limiter (works across serverless instances).
 * One atomic upsert per check.
 */
export async function consumeRateLimit(rule: RateLimitRule, identifier: string) {
  const key = `${rule.name}:${identifier}`.slice(0, 250);
  const rows = await db.$queryRaw<{ count: number; windowStart: Date }[]>`
    INSERT INTO "Throttle" ("key", "count", "windowStart")
    VALUES (${key}, 1, now())
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "Throttle"."windowStart" < now() - make_interval(secs => ${rule.windowSeconds})
        THEN 1 ELSE "Throttle"."count" + 1 END,
      "windowStart" = CASE
        WHEN "Throttle"."windowStart" < now() - make_interval(secs => ${rule.windowSeconds})
        THEN now() ELSE "Throttle"."windowStart" END
    RETURNING "count", "windowStart"`;
  const count = Number(rows[0]?.count ?? 1);
  return { allowed: count <= rule.limit, count, limit: rule.limit };
}

export async function enforceRateLimit(rule: RateLimitRule, identifier: string): Promise<void> {
  const result = await consumeRateLimit(rule, identifier);
  if (!result.allowed) {
    throw new AppError("RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again.");
  }
}

export function ipFromHeaders(h: Headers): string {
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip") || "unknown";
}

export async function getClientIp(): Promise<string> {
  return ipFromHeaders(await headers());
}

/** Opportunistic cleanup of stale limiter rows. */
export async function purgeStaleRateLimits(): Promise<void> {
  await db.$executeRaw`DELETE FROM "Throttle" WHERE "windowStart" < now() - interval '1 day'`;
}
