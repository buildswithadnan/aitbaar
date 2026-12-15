"use server";

import { cookies, headers } from "next/headers";
import { formAction, str, type FormState } from "@/features/form-state";
import { AppError } from "@/lib/errors";
import { enforceRateLimit, RATE_LIMITS, ipFromHeaders } from "@/lib/security/rate-limit";
import { requireParticipant } from "@/lib/auth/participant-session";
import {
  endParticipantSession,
  PARTICIPANT_COOKIE,
  requestParticipantOtp,
  verifyParticipantOtp,
} from "@/server/services/participant-access.service";
import { generateCertificate } from "@/server/services/certificate.service";
import { markAttendance } from "@/server/services/attendance.service";

const ip = async () => ipFromHeaders(await headers());

export async function requestOtpAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    await requestParticipantOtp(str(fd, "email"), { ip: await ip() });
    return {
      ok: true,
      message: "If this email is registered for an event, a 6-digit code has been sent to it.",
    };
  });
}

export async function verifyOtpAction(_prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const { token, maxAgeSeconds } = await verifyParticipantOtp(str(fd, "email"), str(fd, "code"), { ip: await ip() });
    (await cookies()).set(PARTICIPANT_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: maxAgeSeconds,
    });
    return { ok: true };
  });
}

export async function participantSignOutAction(): Promise<void> {
  const store = await cookies();
  await endParticipantSession(store.get(PARTICIPANT_COOKIE)?.value);
  store.delete(PARTICIPANT_COOKIE);
}

/** The participant is taken from the verified session, never from the request body. */
export async function generateCertificateAction(eventId: string): Promise<FormState> {
  return formAction(async () => {
    const participant = await requireParticipant();
    await enforceRateLimit(RATE_LIMITS.certificateGenerate, participant.id);
    const { certificate, created } = await generateCertificate({ participantId: participant.id, eventId });
    return {
      ok: true,
      message: created ? "Your certificate is ready." : "You already have a certificate for this event.",
      data: { certificateId: certificate.certificateId },
    };
  });
}

export async function markAttendanceAction(token: string, _prev: FormState | null, fd: FormData): Promise<FormState> {
  return formAction(async () => {
    const email = str(fd, "email");
    if (!email.trim()) throw new AppError("INVALID_INPUT", "Enter your registered email.");
    const { eventName } = await markAttendance(token, email, { ip: await ip() });
    return { ok: true, message: "Attendance marked successfully.", data: { eventName } };
  });
}
