import Papa from "papaparse";
import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { generateToken } from "@/lib/security/tokens";
import { validateParticipantCSV, type CsvValidationResult } from "@/lib/validation/csv";
import { assertEventAccess, type Actor } from "@/lib/auth/access";
import { writeAudit } from "./audit.service";
import type { Prisma } from "@/generated/prisma/client";

export { validateParticipantCSV };

export interface ImportSummary {
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
  imported: number;
}

/** Preview: validates the file and reports clashes with existing registrations. Writes nothing. */
export async function previewParticipantImport(actor: Actor, eventId: string, csvText: string) {
  await assertEventAccess(actor, eventId);
  const result = validateParticipantCSV(csvText);
  if (result.fatalError) throw new AppError("INVALID_INPUT", result.fatalError);
  const existing = await findExistingRegistrations(eventId, result);
  const rows = result.rows.map((r) =>
    r.status === "valid" && existing.emails.has(r.data!.email)
      ? { ...r, status: "duplicate" as const, errors: ["Already registered for this event"] }
      : r.status === "valid" && r.data!.registrationId && existing.regIds.has(r.data!.registrationId.toLowerCase())
        ? { ...r, status: "duplicate" as const, errors: ["Registration ID already used in this event"] }
        : r,
  );
  return {
    rows,
    summary: {
      total: result.summary.total,
      valid: rows.filter((r) => r.status === "valid").length,
      invalid: result.summary.invalid,
      duplicates: rows.filter((r) => r.status === "duplicate").length,
    },
  };
}

async function findExistingRegistrations(eventId: string, result: CsvValidationResult) {
  const emails = result.rows.filter((r) => r.data).map((r) => r.data!.email);
  const regs = await db.registration.findMany({
    where: { eventId },
    select: { registrationId: true, participant: { select: { email: true } } },
  });
  const emailSet = new Set(emails);
  return {
    emails: new Set(regs.map((r) => r.participant.email).filter((e) => emailSet.has(e))),
    regIds: new Set(regs.map((r) => r.registrationId.toLowerCase())),
  };
}

/**
 * Commit an import. The file is re-validated server-side (never trust the preview), and only
 * valid, not-yet-registered rows are written, atomically.
 */
export async function importParticipants(actor: Actor, eventId: string, csvText: string): Promise<ImportSummary> {
  await assertEventAccess(actor, eventId);
  const validation = validateParticipantCSV(csvText);
  if (validation.fatalError) throw new AppError("INVALID_INPUT", validation.fatalError);

  const valid = validation.rows.filter((r) => r.status === "valid").map((r) => r.data!);

  const imported = await db.$transaction(
    async (tx) => {
      const emails = valid.map((r) => r.email);
      const found = await tx.participant.findMany({ where: { email: { in: emails } }, select: { email: true } });
      const known = new Set(found.map((p) => p.email));

      // Existing participants keep their stored details: an import for one event must not rewrite
      // records that other events (and their certificates) rely on.
      await tx.participant.createMany({
        data: valid
          .filter((r) => !known.has(r.email))
          .map((r) => ({
            name: r.name,
            email: r.email,
            phone: r.phone ?? null,
            organization: r.organization ?? null,
            role: r.role ?? null,
          })),
        skipDuplicates: true,
      });

      const participants = await tx.participant.findMany({
        where: { email: { in: emails } },
        select: { id: true, email: true },
      });
      const idByEmail = new Map(participants.map((p) => [p.email, p.id]));

      const existing = await tx.registration.findMany({
        where: { eventId },
        select: { participantId: true, registrationId: true },
      });
      const registeredIds = new Set(existing.map((r) => r.participantId));
      const usedRegIds = new Set(existing.map((r) => r.registrationId.toLowerCase()));

      const toCreate: Prisma.RegistrationCreateManyInput[] = [];
      for (const row of valid) {
        const participantId = idByEmail.get(row.email);
        if (!participantId || registeredIds.has(participantId)) continue;
        let registrationId = row.registrationId;
        if (registrationId && usedRegIds.has(registrationId.toLowerCase())) continue;
        registrationId ??= `REG-${generateToken(8).toUpperCase()}`;
        usedRegIds.add(registrationId.toLowerCase());
        registeredIds.add(participantId);
        toCreate.push({ eventId, participantId, registrationId });
      }

      if (toCreate.length > 0) await tx.registration.createMany({ data: toCreate, skipDuplicates: true });

      const importedCount = toCreate.length;
      await writeAudit(
        {
          userId: actor.id,
          action: "CSV_IMPORTED",
          entityType: "Event",
          entityId: eventId,
          metadata: { ...validation.summary, imported: importedCount },
        },
        tx,
      );
      return importedCount;
    },
    { timeout: 60_000, maxWait: 10_000 },
  );

  const s = validation.summary;
  return {
    total: s.total,
    valid: s.valid,
    invalid: s.invalid,
    duplicates: s.duplicates + (s.valid - imported),
    imported,
  };
}

export async function listParticipants(
  actor: Actor,
  eventId: string,
  opts: { q?: string; filter?: "all" | "present" | "absent"; page?: number; pageSize?: number } = {},
) {
  await assertEventAccess(actor, eventId);
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.RegistrationWhereInput = {
    eventId,
    ...(opts.filter === "present" ? { participant: { attendances: { some: { eventId } } } } : {}),
    ...(opts.filter === "absent" ? { participant: { attendances: { none: { eventId } } } } : {}),
    ...(q
      ? {
          AND: [
            {
              OR: [
                { participant: { name: { contains: q, mode: "insensitive" } } },
                { participant: { email: { contains: q.toLowerCase() } } },
                { participant: { organization: { contains: q, mode: "insensitive" } } },
                { registrationId: { contains: q, mode: "insensitive" } },
              ],
            },
          ],
        }
      : {}),
  };
  const [total, regs] = await Promise.all([
    db.registration.count({ where }),
    db.registration.findMany({
      where,
      orderBy: { participant: { name: "asc" } },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { participant: true },
    }),
  ]);
  const present = await db.attendance.findMany({
    where: { eventId, participantId: { in: regs.map((r) => r.participantId) } },
    select: { participantId: true },
  });
  const presentIds = new Set(present.map((a) => a.participantId));
  const items = regs.map((r) => ({ ...r, present: presentIds.has(r.participantId) }));
  return { total, page, pageSize, items };
}

/** Neutralise spreadsheet formula injection in exported cells. */
function safeCell(value: string | null | undefined): string {
  const v = value ?? "";
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

export async function exportParticipantsCsv(actor: Actor, eventId: string): Promise<string> {
  await assertEventAccess(actor, eventId);
  const [regs, attendances] = await Promise.all([
    db.registration.findMany({ where: { eventId }, include: { participant: true }, orderBy: { participant: { name: "asc" } } }),
    db.attendance.findMany({ where: { eventId } }),
  ]);
  const byParticipant = new Map(attendances.map((a) => [a.participantId, a]));
  return Papa.unparse(
    regs.map((r) => {
      const a = byParticipant.get(r.participantId);
      return {
        registration_id: safeCell(r.registrationId),
        name: safeCell(r.participant.name),
        email: r.participant.email,
        phone: safeCell(r.participant.phone),
        organization: safeCell(r.participant.organization),
        role: safeCell(r.participant.role),
        attendance: a ? a.status : "ABSENT",
        checked_in_at: a ? a.checkedInAt.toISOString() : "",
      };
    }),
  );
}
