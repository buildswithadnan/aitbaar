import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { assertAdmin, assertEventAccess, type Actor } from "./access";

export type AuthUser = Actor;

/** Current signed-in staff user (ADMIN or HOST), or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  // Role is always read from the database, never from client-controllable data.
  return db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true },
  });
});

/** Any signed-in staff user (HOST or ADMIN). */
export async function requireHost(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return user;
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await requireHost();
  assertAdmin(user);
  return user;
}

export async function requireEventAccess(eventId: string): Promise<AuthUser> {
  const user = await requireHost();
  await assertEventAccess(user, eventId);
  return user;
}

export async function requireCertificateAccess(certificateId: string): Promise<AuthUser> {
  const cert = await db.certificate.findUnique({ where: { certificateId }, select: { eventId: true } });
  if (!cert) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");
  return requireEventAccess(cert.eventId);
}

// ───────── Page helpers (redirect / notFound instead of throwing) ─────────

export async function requirePageUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");
  return user;
}

export async function requirePageAdmin(): Promise<AuthUser> {
  const user = await requirePageUser();
  if (user.role !== "ADMIN") notFound();
  return user;
}

export async function requirePageEventAccess(eventId: string): Promise<AuthUser> {
  const user = await requirePageUser();
  try {
    await assertEventAccess(user, eventId);
  } catch (e) {
    if (e instanceof AppError) notFound();
    throw e;
  }
  return user;
}
