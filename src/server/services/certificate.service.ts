import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { assertEventAccess, type Actor } from "@/lib/auth/access";
import { getStorage, StorageKeys } from "@/lib/storage";
import { verificationUrl } from "@/lib/qr";
import { formatCertificateId, isCertificateIdFormat } from "@/lib/certificates/id";
import { formatEventDate, renderCertificatePdf } from "@/lib/certificates/renderer";
import { templateConfigSchema } from "@/lib/certificates/template-config";
import { writeAudit } from "./audit.service";
import { Prisma, type CertificateType } from "@/generated/prisma/client";

export type EligibilityReason =
  | "PARTICIPANT_NOT_FOUND"
  | "NOT_REGISTERED"
  | "NOT_ATTENDED"
  | "CERTIFICATES_DISABLED"
  | "NO_TEMPLATE";

export type Eligibility =
  | { eligible: true; participantId: string; eventId: string; templateId: string }
  | { eligible: false; reason: EligibilityReason };

/**
 * The single source of truth for certificate eligibility. Always evaluated on the server:
 * participant exists AND registered for the event AND attendance PRESENT
 * AND certificates enabled for the event AND a template is assigned.
 */
export async function checkCertificateEligibility(input: {
  participantId: string;
  eventId: string;
}): Promise<Eligibility> {
  const participant = await db.participant.findUnique({ where: { id: input.participantId }, select: { id: true } });
  if (!participant) return { eligible: false, reason: "PARTICIPANT_NOT_FOUND" };

  const registration = await db.registration.findUnique({
    where: { eventId_participantId: { eventId: input.eventId, participantId: input.participantId } },
    select: { event: { select: { certificateEnabled: true, certificateTemplateId: true } } },
  });
  if (!registration) return { eligible: false, reason: "NOT_REGISTERED" };

  const attendance = await db.attendance.findUnique({
    where: { eventId_participantId: { eventId: input.eventId, participantId: input.participantId } },
    select: { status: true },
  });
  if (!attendance || attendance.status !== "PRESENT") return { eligible: false, reason: "NOT_ATTENDED" };

  if (!registration.event.certificateEnabled) return { eligible: false, reason: "CERTIFICATES_DISABLED" };
  if (!registration.event.certificateTemplateId) return { eligible: false, reason: "NO_TEMPLATE" };

  return {
    eligible: true,
    participantId: input.participantId,
    eventId: input.eventId,
    templateId: registration.event.certificateTemplateId,
  };
}

export type EventCertificateState = "AVAILABLE" | "GENERATED" | "REVOKED" | "NOT_AVAILABLE" | "ABSENT";

/** Events a participant is registered for, with their certificate state. */
export async function getEligibleEvents(participantId: string) {
  const registrations = await db.registration.findMany({
    where: { participantId },
    include: {
      event: { select: { id: true, name: true, date: true, certificateEnabled: true, certificateTemplateId: true } },
    },
    orderBy: { event: { date: "desc" } },
  });
  const eventIds = registrations.map((r) => r.eventId);
  const [attendances, certificates] = await Promise.all([
    db.attendance.findMany({ where: { participantId, eventId: { in: eventIds }, status: "PRESENT" }, select: { eventId: true } }),
    db.certificate.findMany({
      where: { participantId, eventId: { in: eventIds }, certificateType: "PARTICIPATION" },
      select: { eventId: true, certificateId: true, status: true },
    }),
  ]);
  const attended = new Set(attendances.map((a) => a.eventId));
  const certByEvent = new Map(certificates.map((c) => [c.eventId, c]));

  return registrations.map((r) => {
    const cert = certByEvent.get(r.eventId);
    let state: EventCertificateState;
    if (!attended.has(r.eventId)) state = "ABSENT";
    else if (cert) state = cert.status === "REVOKED" ? "REVOKED" : "GENERATED";
    else if (r.event.certificateEnabled && r.event.certificateTemplateId) state = "AVAILABLE";
    else state = "NOT_AVAILABLE";
    return {
      eventId: r.event.id,
      eventName: r.event.name,
      eventDate: r.event.date,
      state,
      certificateId: cert?.certificateId ?? null,
    };
  });
}

async function nextCertificateId(code: string, year: number): Promise<string> {
  const counter = await db.counter.upsert({
    where: { key: `cert:${code}:${year}` },
    create: { key: `cert:${code}:${year}`, value: 1 },
    update: { value: { increment: 1 } },
  });
  return formatCertificateId(code, year, counter.value);
}

/**
 * Participant-initiated, idempotent certificate generation.
 * Duplicates are prevented by UNIQUE(eventId, participantId, certificateType); if two requests
 * race, the loser discards its file and returns the winner's certificate.
 */
export async function generateCertificate(input: {
  participantId: string;
  eventId: string;
  certificateType?: CertificateType;
}) {
  const certificateType = input.certificateType ?? "PARTICIPATION";
  const uniqueWhere = {
    eventId_participantId_certificateType: {
      eventId: input.eventId,
      participantId: input.participantId,
      certificateType,
    },
  };

  const eligibility = await checkCertificateEligibility(input);
  if (!eligibility.eligible) {
    throw new AppError("NOT_ELIGIBLE", "You are not eligible for this certificate.");
  }

  const existing = await db.certificate.findUnique({ where: uniqueWhere });
  if (existing) return { certificate: existing, created: false };

  const [event, participant, template] = await Promise.all([
    db.event.findUniqueOrThrow({ where: { id: input.eventId } }),
    db.participant.findUniqueOrThrow({ where: { id: input.participantId } }),
    db.certificateTemplate.findUniqueOrThrow({ where: { id: eligibility.templateId } }),
  ]);
  const config = templateConfigSchema.parse(template.configuration);
  const storage = getStorage();

  const background = await storage.get(template.imageKey);
  if (!background) throw new Error(`Template image missing from storage: ${template.imageKey}`);

  const certificateId = await nextCertificateId(event.certificateCode, new Date().getUTCFullYear());
  const pdf = await renderCertificatePdf({
    background: { bytes: background.body, mimeType: background.contentType },
    width: template.width,
    height: template.height,
    config,
    verificationUrl: verificationUrl(certificateId),
    values: {
      participantName: participant.name,
      eventName: event.name,
      eventDate: formatEventDate(event.date),
      certificateId,
      organization: participant.organization ?? undefined,
    },
  });

  const fileKey = StorageKeys.certificate(event.id, certificateId);
  await storage.upload(fileKey, pdf, "application/pdf");

  try {
    const certificate = await db.$transaction(async (tx) => {
      const created = await tx.certificate.create({
        data: {
          certificateId,
          eventId: event.id,
          participantId: participant.id,
          templateId: template.id,
          certificateType,
          fileKey,
          fileUrl: `/api/certificates/${certificateId}/file`,
        },
      });
      await writeAudit(
        {
          userId: null,
          action: "CERTIFICATE_GENERATED",
          entityType: "Certificate",
          entityId: created.id,
          metadata: { certificateId, eventId: event.id, participantId: participant.id, selfService: true },
        },
        tx,
      );
      return created;
    });
    return { certificate, created: true };
  } catch (e) {
    await storage.delete(fileKey).catch(() => undefined);
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const winner = await db.certificate.findUnique({ where: uniqueWhere });
      if (winner) return { certificate: winner, created: false };
    }
    throw e;
  }
}

export async function getCertificate(certificateId: string) {
  if (!isCertificateIdFormat(certificateId)) return null;
  return db.certificate.findUnique({
    where: { certificateId },
    include: { event: { select: { id: true, name: true, createdById: true } }, participant: { select: { id: true, name: true } } },
  });
}

export async function getCertificateFile(certificateId: string) {
  const cert = await getCertificate(certificateId);
  if (!cert) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");
  if (cert.status === "REVOKED") throw new AppError("CERTIFICATE_REVOKED", "This certificate has been revoked.");
  const file = await getStorage().get(cert.fileKey);
  if (!file) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");
  return { cert, body: file.body };
}

export async function revokeCertificate(actor: Actor, certificateId: string, reason?: string) {
  const cert = await db.certificate.findUnique({ where: { certificateId } });
  if (!cert) throw new AppError("CERTIFICATE_NOT_FOUND", "Certificate not found.");
  await assertEventAccess(actor, cert.eventId);
  if (cert.status === "REVOKED") return cert;
  return db.$transaction(async (tx) => {
    const updated = await tx.certificate.update({
      where: { id: cert.id },
      data: { status: "REVOKED", revokedAt: new Date() },
    });
    await writeAudit(
      {
        userId: actor.id,
        action: "CERTIFICATE_REVOKED",
        entityType: "Certificate",
        entityId: cert.id,
        metadata: { certificateId, reason: reason?.slice(0, 500) ?? null },
      },
      tx,
    );
    return updated;
  });
}

export interface PublicVerification {
  certificateId: string;
  status: "VALID" | "REVOKED";
  participantName: string;
  eventName: string;
  certificateType: CertificateType;
  issuedAt: Date;
}

/** Public verification. Returns ONLY non-private fields (never email, phone, or internal ids). */
export async function verifyCertificate(certificateId: string): Promise<PublicVerification | null> {
  const id = certificateId.trim().toUpperCase();
  if (!isCertificateIdFormat(id)) return null;
  const cert = await db.certificate.findUnique({
    where: { certificateId: id },
    select: {
      certificateId: true,
      status: true,
      certificateType: true,
      issuedAt: true,
      participant: { select: { name: true } },
      event: { select: { name: true } },
    },
  });
  if (!cert) return null;
  return {
    certificateId: cert.certificateId,
    status: cert.status === "REVOKED" ? "REVOKED" : "VALID",
    participantName: cert.participant.name,
    eventName: cert.event.name,
    certificateType: cert.certificateType,
    issuedAt: cert.issuedAt,
  };
}

export async function listCertificates(
  actor: Actor,
  opts: { page?: number; pageSize?: number; q?: string; eventId?: string } = {},
) {
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const q = opts.q?.trim();
  const where: Prisma.CertificateWhereInput = {
    ...(actor.role === "ADMIN" ? {} : { event: { createdById: actor.id } }),
    ...(opts.eventId ? { eventId: opts.eventId } : {}),
    ...(q
      ? {
          OR: [
            { certificateId: { contains: q.toUpperCase() } },
            { participant: { name: { contains: q, mode: "insensitive" } } },
            { participant: { email: { contains: q.toLowerCase() } } },
          ],
        }
      : {}),
  };
  const [total, items] = await Promise.all([
    db.certificate.count({ where }),
    db.certificate.findMany({
      where,
      orderBy: { issuedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        event: { select: { name: true, createdBy: { select: { name: true } } } },
        participant: { select: { name: true, email: true } },
      },
    }),
  ]);
  return { total, page, pageSize, items };
}
