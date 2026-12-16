"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireHost } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { formAction, str, type FormState } from "@/features/form-state";
import {
  createEvent,
  transitionEvent,
  updateCertificateSettings,
  updateEvent,
} from "@/server/services/event.service";
import { closeAttendance, openAttendance, setAttendanceManually } from "@/server/services/attendance.service";
import { previewParticipantImport, importParticipants } from "@/server/services/participant.service";
import { revokeCertificate } from "@/server/services/certificate.service";
import type { EventStatus } from "@/generated/prisma/client";

function eventFields(fd: FormData) {
  return {
    name: str(fd, "name"),
    description: str(fd, "description"),
    date: str(fd, "date"),
    startTime: str(fd, "startTime"),
    endTime: str(fd, "endTime"),
    location: str(fd, "location"),
    certificateCode: str(fd, "certificateCode") || undefined,
  };
}

export async function createEventAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const event = await createEvent(actor, eventFields(fd));
    redirect(`/organizer/events/${event.id}`);
  });
}

export async function updateEventAction(eventId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    await updateEvent(actor, eventId, eventFields(fd));
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return { ok: true, message: "Event updated." };
  });
}

export async function transitionEventAction(eventId: string, to: EventStatus): Promise<FormState> {
  return formAction(async () => {
    await transitionEvent(await requireHost(), eventId, to);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
  });
}

export async function openAttendanceAction(eventId: string): Promise<FormState> {
  return formAction(async () => {
    await openAttendance(await requireHost(), eventId);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
  });
}

export async function closeAttendanceAction(eventId: string): Promise<FormState> {
  return formAction(async () => {
    await closeAttendance(await requireHost(), eventId);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
  });
}

export async function certificateSettingsAction(
  eventId: string,
  _prev: FormState | null,
  fd: FormData,
): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    await updateCertificateSettings(actor, eventId, {
      enabled: fd.get("enabled") === "on",
      templateId: str(fd, "templateId") || null,
    });
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return { ok: true, message: "Certificate settings saved." };
  });
}

export async function manualAttendanceAction(
  eventId: string,
  participantId: string,
  present: boolean,
): Promise<FormState> {
  return formAction(async () => {
    await setAttendanceManually(await requireHost(), eventId, participantId, present);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
  });
}

const MAX_CSV_BYTES = 2 * 1024 * 1024;

async function readCsv(fd: FormData): Promise<string> {
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) throw new AppError("INVALID_INPUT", "Choose a CSV file to upload.");
  const name = file.name.toLowerCase();
  if (!name.endsWith(".csv") || !/(csv|excel|plain|octet-stream)/.test(file.type || "text/csv")) {
    throw new AppError("INVALID_INPUT", "Unsupported file. Upload a .csv file.");
  }
  if (file.size > MAX_CSV_BYTES) throw new AppError("INVALID_INPUT", "The CSV file is too large (maximum 2 MB).");
  const text = await file.text();
  if (text.includes("\u0000")) throw new AppError("INVALID_INPUT", "Unsupported file. Upload a text CSV file.");
  return text;
}

export interface PreviewData {
  csv: string;
  summary: { total: number; valid: number; invalid: number; duplicates: number };
  rows: { line: number; status: "valid" | "invalid" | "duplicate"; errors: string[]; name?: string; email?: string }[];
}

export async function previewImportAction(eventId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const csv = await readCsv(fd);
    const result = await previewParticipantImport(actor, eventId, csv);
    const data: PreviewData = {
      csv,
      summary: result.summary,
      rows: result.rows.slice(0, 200).map((r) => ({
        line: r.line,
        status: r.status,
        errors: r.errors,
        name: r.data?.name,
        email: r.data?.email,
      })),
    };
    return { ok: true, data };
  });
}

export async function commitImportAction(eventId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const actor = await requireHost();
    const csv = str(fd, "csv");
    if (!csv) throw new AppError("INVALID_INPUT", "Nothing to import.");
    const summary = await importParticipants(actor, eventId, csv);
    revalidatePath(`/organizer/events/${eventId}`, "layout");
    return { ok: true, data: summary };
  });
}

export async function revokeCertificateAction(certificateId: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    await revokeCertificate(await requireHost(), certificateId, str(fd, "reason") || undefined);
    revalidatePath("/organizer/certificates");
    revalidatePath("/admin/certificates");
    return { ok: true, message: "Certificate revoked." };
  });
}
