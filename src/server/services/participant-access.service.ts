import { db } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { sendEmail } from "@/lib/email";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/security/rate-limit";
import { generateOtp, generateToken, safeEqualHex, sha256 } from "@/lib/security/tokens";
import { emailSchema } from "@/lib/validation/email";
import { ACTIVE_STATUSES } from "@/lib/registration/state";

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
export const PARTICIPANT_SESSION_TTL_MS = 60 * 60 * 1000;
export const PARTICIPANT_COOKIE = "aitbaar_participant";

function pepper() {
  return process.env.BETTER_AUTH_SECRET ?? "dev-only-pepper";
}
const hashCode = (email: string, code: string) => sha256(`${pepper()}:${email}:${code}`);
const hashSession = (token: string) => sha256(`${pepper()}:session:${token}`);

function parseEmail(raw: string): string {
  const parsed = emailSchema.safeParse(raw);
  if (!parsed.success) throw new AppError("INVALID_INPUT", "Enter a valid email address.");
  return parsed.data;
}

/**
 * Step 1: email a one-time code. The response is identical whether or not the email is known,
 * so this endpoint cannot be used to discover who is registered.
 */
export async function requestParticipantOtp(emailInput: string, ctx: { ip: string }) {
  const email = parseEmail(emailInput);
  await enforceRateLimit(RATE_LIMITS.otpRequest, ctx.ip);
  await enforceRateLimit(RATE_LIMITS.otpRequest, `email:${email}`);

  // Going, pending and waitlisted guests can sign in (to see their status, cancel, or get certificates).
  // Declined and cancelled guests are treated like unknown emails.
  const participant = await db.participant.findUnique({
    where: { email },
    select: { id: true, registrations: { where: { status: { in: ACTIVE_STATUSES } }, select: { id: true }, take: 1 } },
  });
  if (participant && participant.registrations.length > 0) {
    const code = generateOtp();
    await db.participantAccess.deleteMany({ where: { email, verifiedAt: null } });
    await db.participantAccess.create({
      data: { email, codeHash: hashCode(email, code), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
    });
    await sendEmail({
      to: email,
      subject: "Your Aitbaar verification code",
      text: `Your verification code is ${code}. It expires in 10 minutes.\n\nIf you did not request it, ignore this email.`,
    });
  }
  return { sent: true as const };
}

/** Step 2: exchange the code for a short-lived participant session token. */
export async function verifyParticipantOtp(emailInput: string, codeInput: string, ctx: { ip: string }) {
  const email = parseEmail(emailInput);
  await enforceRateLimit(RATE_LIMITS.otpVerify, ctx.ip);
  await enforceRateLimit(RATE_LIMITS.otpVerify, `email:${email}`);

  const code = codeInput.replace(/\s+/g, "");
  const invalid = new AppError("IDENTITY_NOT_VERIFIED", "That code is invalid or has expired.");
  if (!/^\d{6}$/.test(code)) throw invalid;

  const access = await db.participantAccess.findFirst({
    where: { email, verifiedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!access || access.attempts >= OTP_MAX_ATTEMPTS) throw invalid;

  // Count the attempt first so parallel guesses cannot exceed the limit.
  const bumped = await db.participantAccess.updateMany({
    where: { id: access.id, attempts: { lt: OTP_MAX_ATTEMPTS }, verifiedAt: null },
    data: { attempts: { increment: 1 } },
  });
  if (bumped.count === 0) throw invalid;
  if (!safeEqualHex(access.codeHash, hashCode(email, code))) throw invalid;

  const token = generateToken(40);
  const claimed = await db.participantAccess.updateMany({
    where: { id: access.id, verifiedAt: null },
    data: {
      verifiedAt: new Date(),
      sessionTokenHash: hashSession(token),
      sessionExpiresAt: new Date(Date.now() + PARTICIPANT_SESSION_TTL_MS),
    },
  });
  if (claimed.count === 0) throw invalid; // code already consumed
  return { token, maxAgeSeconds: PARTICIPANT_SESSION_TTL_MS / 1000 };
}

export async function getParticipantFromToken(token: string | undefined) {
  if (!token || token.length < 20) return null;
  const access = await db.participantAccess.findUnique({ where: { sessionTokenHash: hashSession(token) } });
  if (!access?.sessionExpiresAt || access.sessionExpiresAt < new Date()) return null;
  const participant = await db.participant.findUnique({
    where: { email: access.email },
    select: { id: true, name: true, email: true },
  });
  return participant;
}

export async function endParticipantSession(token: string | undefined) {
  if (!token) return;
  await db.participantAccess.deleteMany({ where: { sessionTokenHash: hashSession(token) } });
}
